import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { openDatabase, type DB } from "./db.js";
import { recheckPayments, type PaymentGateway } from "./billing.js";

/** Stands in for Zarinpal: remembers requests and pays whatever `paid` holds. */
const fake = {
    requests: [] as { amountRial: number; authority: string }[],
    paid: new Set<string>(),
    verifyCalls: 0,
    down: false,
};
let counter = 0;

const gateway: PaymentGateway = {
    async request({ amountRial }) {
        const authority = `S${String(++counter).padStart(35, "0")}`;
        fake.requests.push({ amountRial, authority });
        return { authority, payUrl: `https://sandbox.zarinpal.com/pg/StartPay/${authority}` };
    },
    async verify({ amountRial, authority }) {
        fake.verifyCalls += 1;
        if (fake.down) throw new Error("timeout");
        const request = fake.requests.find((item) => item.authority === authority);
        if (!request || request.amountRial !== amountRial || !fake.paid.has(authority)) {
            return { ok: false, code: -51 };
        }
        return { ok: true, refId: `ref-${authority.slice(-3)}`, cardPan: "502229******5995" };
    },
};

let db: DB;
let server: Server;
let base: string;
const APP_URL = "http://app.test";

before(async () => {
    db = openDatabase(":memory:");
    server = createApp(db, { registerLimit: 1000, gateway, appUrl: APP_URL }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => {
    server.close();
});

let phoneCounter = 0;

async function teacher() {
    let cookie = "";
    const call = async (method: string, path: string, body?: unknown) => {
        const response = await fetch(base + path, {
            method,
            redirect: "manual",
            headers: {
                ...(body !== undefined ? { "content-type": "application/json" } : {}),
                ...(cookie ? { cookie } : {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) cookie = setCookie.split(";")[0];
        const text = await response.text();
        return {
            status: response.status,
            json: text ? JSON.parse(text) : null,
            location: response.headers.get("location"),
        };
    };

    const phone = `0935${String(1000000 + phoneCounter++).slice(-7)}`;
    const result = await call("POST", "/auth/register", { name: "Teacher", phone, password: "secret-pass" });
    assert.equal(result.status, 201);
    return { call, id: result.json.user.id as number, subscription: result.json.subscription };
}

/** Zarinpal sends the payer back with these two values. */
const callback = (authority: string, status: "OK" | "NOK") =>
    fetch(`${base}/billing/callback?Authority=${authority}&Status=${status}`, { redirect: "manual" });

const expire = (userId: number) =>
    db.prepare("UPDATE users SET subscription_until = ? WHERE id = ?").run("2000-01-01T00:00:00.000Z", userId);

const daysLeft = (until: string) => Math.round((new Date(until).getTime() - Date.now()) / 86_400_000);

describe("subscription", () => {
    test("new accounts get 7 free days", async () => {
        const { call, subscription } = await teacher();
        assert.equal(subscription.active, true);
        assert.equal(subscription.trial, true);
        assert.equal(daysLeft(subscription.until), 7);

        const billing = await call("GET", "/billing");
        assert.deepEqual(
            billing.json.plans.map((plan: { id: string; price: number }) => [plan.id, plan.price]),
            [
                ["1m", 348_000],
                ["3m", 930_000],
                ["6m", 1_700_000],
            ]
        );
        assert.equal(billing.json.available, true);
    });

    test("after it runs out, data is locked but can be backed up, and renewing brings it back", async () => {
        const { call, id } = await teacher();
        const created = await call("POST", "/students", { name: "Sara", language: "English", level: "A1" });
        assert.equal(created.status, 201);

        expire(id);
        const me = await call("GET", "/auth/me");
        assert.equal(me.json.subscription.active, false);

        assert.equal((await call("POST", "/students", { name: "Ali", language: "English", level: "A1" })).status, 402);
        assert.equal((await call("DELETE", `/students/${created.json.id}`)).status, 402);
        const locked = await call("GET", "/data");
        assert.equal(locked.status, 402);
        assert.equal(locked.json.data, undefined);

        // The backup still has everything, and paying is possible
        const backup = await call("GET", "/export");
        assert.equal(backup.status, 200);
        assert.equal(backup.json.students.length, 1);
        assert.equal((await call("POST", "/import", backup.json)).status, 402);
        assert.equal((await call("GET", "/billing")).status, 200);

        await call("POST", "/billing/checkout", { plan: "1m" });
        const { authority } = fake.requests.at(-1)!;
        fake.paid.add(authority);
        await callback(authority, "OK");
        assert.equal((await call("GET", "/data")).json.data.students.length, 1);
    });
});

describe("paying with Zarinpal", () => {
    test("checkout charges the plan price in rial and sends the payer to Zarinpal", async () => {
        const { call } = await teacher();
        const result = await call("POST", "/billing/checkout", { plan: "3m", locale: "en" });
        assert.equal(result.status, 200);
        assert.match(result.json.url, /^https:\/\/sandbox\.zarinpal\.com\/pg\/StartPay\/S\d+$/);
        assert.equal(fake.requests.at(-1)!.amountRial, 9_300_000);

        assert.equal((await call("POST", "/billing/checkout", { plan: "12m" })).status, 400);
    });

    test("a successful payment extends the subscription once", async () => {
        const { call } = await teacher();
        await call("POST", "/billing/checkout", { plan: "1m", locale: "en" });
        const { authority } = fake.requests.at(-1)!;
        fake.paid.add(authority);

        const response = await callback(authority, "OK");
        assert.equal(response.status, 303);
        assert.equal(response.headers.get("location"), `${APP_URL}/en/subscription?payment=paid`);

        let billing = await call("GET", "/billing");
        // 7 free days left + 30 paid days
        assert.equal(daysLeft(billing.json.subscription.until), 37);
        assert.equal(billing.json.subscription.trial, false);
        assert.equal(billing.json.payments.length, 1);
        assert.equal(billing.json.payments[0].price, 348_000);
        assert.equal(billing.json.payments[0].cardPan, "502229******5995");

        // Coming back to the same address again adds nothing and does not ask Zarinpal again
        const verifyCalls = fake.verifyCalls;
        await callback(authority, "OK");
        assert.equal(fake.verifyCalls, verifyCalls);
        billing = await call("GET", "/billing");
        assert.equal(daysLeft(billing.json.subscription.until), 37);
    });

    test("an expired account starts counting from today", async () => {
        const { call, id } = await teacher();
        expire(id);
        await call("POST", "/billing/checkout", { plan: "6m" });
        const { authority } = fake.requests.at(-1)!;
        fake.paid.add(authority);

        const response = await callback(authority, "OK");
        assert.equal(response.headers.get("location"), `${APP_URL}/fa/subscription?payment=paid`);

        const me = await call("GET", "/auth/me");
        assert.equal(me.json.subscription.active, true);
        assert.equal(daysLeft(me.json.subscription.until), 180);
        assert.equal((await call("POST", "/notes", { title: "Back again" })).status, 201);
    });

    test("cancelled, unpaid and unknown payments add nothing", async () => {
        const { call } = await teacher();

        await call("POST", "/billing/checkout", { plan: "1m" });
        const cancelled = fake.requests.at(-1)!.authority;
        let response = await callback(cancelled, "NOK");
        assert.equal(response.headers.get("location"), `${APP_URL}/fa/subscription?payment=cancelled`);

        // Says OK, but Zarinpal does not confirm it
        await call("POST", "/billing/checkout", { plan: "1m" });
        response = await callback(fake.requests.at(-1)!.authority, "OK");
        assert.equal(response.headers.get("location"), `${APP_URL}/fa/subscription?payment=failed`);

        response = await callback("S-not-a-real-one", "OK");
        assert.equal(response.headers.get("location"), `${APP_URL}/fa/subscription?payment=failed`);

        const billing = await call("GET", "/billing");
        assert.equal(daysLeft(billing.json.subscription.until), 7);
        assert.equal(billing.json.payments.length, 0);
        assert.equal(billing.json.subscription.trial, true);
    });

    test("a payment whose result was lost is found again and counted once", async () => {
        const { call } = await teacher();
        const later = (hours: number) => ({ now: new Date(Date.now() + hours * 3_600_000) });

        // Paid, but Zarinpal did not answer when the payer came back
        await call("POST", "/billing/checkout", { plan: "1m" });
        const slow = fake.requests.at(-1)!.authority;
        fake.paid.add(slow);
        fake.down = true;
        const response = await callback(slow, "OK");
        assert.equal(response.headers.get("location"), `${APP_URL}/fa/subscription?payment=checking`);
        await recheckPayments(db, gateway, later(0.1));
        fake.down = false;
        assert.equal((await call("GET", "/billing")).json.payments.length, 0);

        // Paid, but the payer closed the page and never came back
        await call("POST", "/billing/checkout", { plan: "3m" });
        fake.paid.add(fake.requests.at(-1)!.authority);

        await recheckPayments(db, gateway, later(0.1));
        await recheckPayments(db, gateway, later(0.2));
        const billing = await call("GET", "/billing");
        assert.equal(billing.json.payments.length, 2);
        assert.ok(Math.abs(daysLeft(billing.json.subscription.until) - (7 + 30 + 90)) <= 1);
    });

    test("an unpaid payment is closed after a day", async () => {
        const { call } = await teacher();
        await call("POST", "/billing/checkout", { plan: "1m" });
        const { authority } = fake.requests.at(-1)!;
        const status = () =>
            (db.prepare("SELECT status FROM payments WHERE authority = ?").get(authority) as { status: string }).status;

        await recheckPayments(db, gateway, { now: new Date(Date.now() + 3_600_000) });
        assert.equal(status(), "pending");
        await recheckPayments(db, gateway, { now: new Date(Date.now() + 25 * 3_600_000) });
        assert.equal(status(), "failed");
    });

    test("checkout needs a login", async () => {
        const response = await fetch(`${base}/billing/checkout`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ plan: "1m" }),
        });
        assert.equal(response.status, 401);
    });
});

describe("without Zarinpal set up", () => {
    test("checkout says payments are unavailable", async () => {
        const app = createApp(openDatabase(":memory:"), { gateway: null }).listen(0);
        await new Promise((resolve) => app.once("listening", resolve));
        const url = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api`;

        const register = await fetch(`${url}/auth/register`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "T", phone: "09350000001", password: "secret-pass" }),
        });
        const cookie = register.headers.get("set-cookie")!.split(";")[0];
        const response = await fetch(`${url}/billing/checkout`, {
            method: "POST",
            headers: { "content-type": "application/json", cookie },
            body: JSON.stringify({ plan: "1m" }),
        });
        assert.equal(response.status, 503);
        app.close();
    });
});
