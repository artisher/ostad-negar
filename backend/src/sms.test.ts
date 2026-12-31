import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { openDatabase, type DB } from "./db.js";
import { createFarazSms, type SmsSender } from "./sms.js";

/** Remembers every code "sent", and can be told to fail. */
const outbox: { phone: string; code: string }[] = [];
let failNext = false;
const fakeSms: SmsSender = {
    async sendCode(phone, code) {
        if (failNext) {
            failNext = false;
            throw new Error("provider down");
        }
        outbox.push({ phone, code });
    },
};

let db: DB;
let server: Server;
let base: string;
let plainServer: Server;
let plainBase: string;

async function listen(app: ReturnType<typeof createApp>) {
    const s = app.listen(0);
    await new Promise((resolve) => s.once("listening", resolve));
    return { s, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}/api` };
}

before(async () => {
    db = openDatabase(":memory:");
    const withSms = await listen(createApp(db, { registerLimit: 1000, sms: fakeSms, smsDailyLimit: 1000, codesPerIpLimit: 1000 }));
    server = withSms.s;
    base = withSms.url;
    const withoutSms = await listen(createApp(openDatabase(":memory:"), { registerLimit: 1000 }));
    plainServer = withoutSms.s;
    plainBase = withoutSms.url;
});

after(() => {
    server.close();
    plainServer.close();
});

beforeEach(() => {
    outbox.length = 0;
    failNext = false;
});

function client(url = () => base) {
    let cookie = "";
    return async function call(method: string, path: string, body?: unknown) {
        const response = await fetch(url() + path, {
            method,
            headers: {
                ...(body !== undefined ? { "content-type": "application/json" } : {}),
                ...(cookie ? { cookie } : {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) cookie = setCookie.split(";")[0];
        return { status: response.status, json: await response.json() };
    };
}

let counter = 0;
const newPhone = () => `0935${String(2000000 + counter++).slice(-7)}`;
const lastCode = (phone: string) => [...outbox].reverse().find((sms) => sms.phone === phone)?.code;
/** Lets the next code for this phone be asked for right away. */
const skipWait = (phone: string) =>
    db.prepare("UPDATE verification_codes SET created_at = '2000-01-01T00:00:00.000Z' WHERE phone = ?").run(phone);

async function registerWithCode(phone = newPhone(), password = "secret-pass") {
    const call = client();
    const sent = await call("POST", "/auth/send-code", { phone, purpose: "register" });
    assert.equal(sent.status, 200);
    const result = await call("POST", "/auth/register", { name: "Teacher", phone, password, code: lastCode(phone) });
    assert.equal(result.status, 201);
    return { call, phone, password };
}

describe("SMS codes at sign-up", () => {
    test("the server says whether SMS codes are on", async () => {
        assert.deepEqual((await client()("GET", "/auth/options")).json, { smsVerification: true });
        assert.deepEqual((await client(() => plainBase)("GET", "/auth/options")).json, { smsVerification: false });
    });

    test("an Iranian number needs the code it was sent", async () => {
        const call = client();
        const phone = newPhone();
        const body = { name: "Teacher", phone, password: "secret-pass" };

        assert.equal((await call("POST", "/auth/register", body)).json.error, "codeRequired");

        const sent = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.deepEqual(sent.json, { sent: true, resendAfter: 120 });
        const code = lastCode(phone)!;
        assert.match(code, /^\d{6}$/);

        const wrong = code === "000000" ? "111111" : "000000";
        assert.equal((await call("POST", "/auth/register", { ...body, code: wrong })).json.error, "wrongCode");

        const ok = await call("POST", "/auth/register", { ...body, code });
        assert.equal(ok.status, 201);
        const row = db.prepare("SELECT phone_verified_at FROM users WHERE phone = ?").get(phone) as {
            phone_verified_at: string | null;
        };
        assert.ok(row.phone_verified_at);
    });

    test("a code typed with Persian digits works", async () => {
        const call = client();
        const phone = newPhone();
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        const persian = lastCode(phone)!.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
        const result = await call("POST", "/auth/register", { name: "T", phone, password: "secret-pass", code: persian });
        assert.equal(result.status, 201);
    });

    test("a code works once, and not for another number", async () => {
        const { phone } = await registerWithCode();
        const used = db
            .prepare("SELECT COUNT(*) AS count FROM verification_codes WHERE phone = ? AND used_at IS NULL")
            .get(phone) as { count: number };
        assert.equal(used.count, 0);

        const call = client();
        const first = newPhone();
        const second = newPhone();
        await call("POST", "/auth/send-code", { phone: first, purpose: "register" });
        const result = await call("POST", "/auth/register", {
            name: "T",
            phone: second,
            password: "secret-pass",
            code: lastCode(first),
        });
        assert.equal(result.json.error, "wrongCode");
    });

    test("no code is sent for a number that already has an account", async () => {
        const { phone } = await registerWithCode();
        outbox.length = 0;
        const result = await client()("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(result.status, 409);
        assert.equal(result.json.error, "phoneTaken");
        assert.equal(outbox.length, 0);
    });

    test("a new code has to wait two minutes", async () => {
        const call = client();
        const phone = newPhone();
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        const again = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(again.status, 429);
        assert.equal(again.json.error, "codeTooSoon");
        assert.ok(again.json.details.retryAfter > 100);
        assert.equal(outbox.length, 1);
    });

    test("a sign-up code doesn't make a reset code wait", async () => {
        const { phone } = await registerWithCode();
        const reset = await client()("POST", "/auth/send-code", { phone, purpose: "reset" });
        assert.equal(reset.status, 200);
        assert.equal(outbox.length, 2);
    });

    test("only the newest code works", async () => {
        const call = client();
        const phone = newPhone();
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        const oldCode = lastCode(phone)!;
        skipWait(phone);
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        const newCode = lastCode(phone)!;

        const body = { name: "T", phone, password: "secret-pass" };
        if (oldCode !== newCode) {
            assert.equal((await call("POST", "/auth/register", { ...body, code: oldCode })).json.error, "wrongCode");
        }
        assert.equal((await call("POST", "/auth/register", { ...body, code: newCode })).status, 201);
    });

    test("five wrong guesses use up a code", async () => {
        const call = client();
        const phone = newPhone();
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        const code = lastCode(phone)!;
        const wrong = code === "000000" ? "111111" : "000000";
        const body = { name: "T", phone, password: "secret-pass" };

        for (let i = 0; i < 5; i++) {
            assert.equal((await call("POST", "/auth/register", { ...body, code: wrong })).json.error, "wrongCode");
        }
        assert.equal((await call("POST", "/auth/register", { ...body, code })).json.error, "wrongCode");
    });

    test("an old code stops working after five minutes", async () => {
        const call = client();
        const phone = newPhone();
        await call("POST", "/auth/send-code", { phone, purpose: "register" });
        db.prepare("UPDATE verification_codes SET expires_at = '2000-01-01T00:00:00.000Z' WHERE phone = ?").run(phone);
        const result = await call("POST", "/auth/register", {
            name: "T",
            phone,
            password: "secret-pass",
            code: lastCode(phone),
        });
        assert.equal(result.json.error, "wrongCode");
    });

    test("a number outside Iran can't sign up", async () => {
        const call = client();
        const phone = `+4479${String(10000000 + counter++)}`;
        const asked = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(asked.status, 400);
        assert.equal(asked.json.error, "iranOnly");
        assert.equal(outbox.length, 0);
        const result = await call("POST", "/auth/register", { name: "T", phone, password: "secret-pass" });
        assert.equal(result.status, 400);
        assert.equal(result.json.error, "iranOnly");
    });

    test("when the SMS can't be sent, the person can try again at once", async () => {
        const call = client();
        const phone = newPhone();
        failNext = true;
        const failed = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(failed.status, 502);
        assert.equal(failed.json.error, "smsFailed");

        const retry = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(retry.status, 200);
        assert.equal(outbox.length, 1);
    });

    test("one number gets at most five codes a day", async () => {
        const call = client();
        const phone = newPhone();
        for (let i = 0; i < 5; i++) {
            skipWait(phone);
            // Keep them inside the last day
            db.prepare("UPDATE verification_codes SET created_at = ? WHERE phone = ?").run(
                new Date(Date.now() - 10 * 60 * 1000).toISOString(),
                phone
            );
            assert.equal((await call("POST", "/auth/send-code", { phone, purpose: "register" })).status, 200);
        }
        db.prepare("UPDATE verification_codes SET created_at = ? WHERE phone = ?").run(
            new Date(Date.now() - 10 * 60 * 1000).toISOString(),
            phone
        );
        const sixth = await call("POST", "/auth/send-code", { phone, purpose: "register" });
        assert.equal(sixth.json.error, "tooManyCodes");
    });
});

describe("limits for everyone together", () => {
    test("one address and the whole site have a daily cap", async () => {
        const capDb = openDatabase(":memory:");
        const { s, url } = await listen(
            createApp(capDb, { registerLimit: 1000, sms: fakeSms, smsDailyLimit: 3, codesPerIpLimit: 2 })
        );
        try {
            const call = client(() => url);
            assert.equal((await call("POST", "/auth/send-code", { phone: newPhone(), purpose: "register" })).status, 200);
            assert.equal((await call("POST", "/auth/send-code", { phone: newPhone(), purpose: "register" })).status, 200);
            const third = await call("POST", "/auth/send-code", { phone: newPhone(), purpose: "register" });
            assert.equal(third.json.error, "tooManyCodes");

            capDb.prepare("INSERT INTO verification_codes (phone, purpose, code_hash, expires_at) VALUES ('x', 'register', 'x', 'x')").run();
            const overSite = await call("POST", "/auth/send-code", { phone: newPhone(), purpose: "register" });
            assert.equal(overSite.json.error, "smsUnavailable");
        } finally {
            s.close();
        }
    });
});

describe("forgot password by SMS", () => {
    test("a code lets the teacher choose a new password and signs out other devices", async () => {
        const { call: oldDevice, phone, password } = await registerWithCode();
        assert.equal((await oldDevice("GET", "/auth/me")).status, 200);

        const call = client();
        const sent = await call("POST", "/auth/send-code", { phone, purpose: "reset" });
        assert.equal(sent.status, 200);
        const code = lastCode(phone);
        assert.ok(code);

        const reset = await call("POST", "/auth/reset-password", { phone, code, newPassword: "brand-new-pass" });
        assert.equal(reset.status, 200);
        assert.equal(reset.json.user.phone, phone);
        assert.equal((await call("GET", "/auth/me")).status, 200);

        assert.equal((await oldDevice("GET", "/auth/me")).status, 401);
        assert.equal((await client()("POST", "/auth/login", { phone, password })).status, 401);
        assert.equal((await client()("POST", "/auth/login", { phone, password: "brand-new-pass" })).status, 200);
    });

    test("an unknown number gets the same answer but no SMS", async () => {
        const phone = newPhone();
        const result = await client()("POST", "/auth/send-code", { phone, purpose: "reset" });
        assert.equal(result.status, 200);
        assert.equal(result.json.sent, true);
        assert.equal(outbox.length, 0);
    });

    test("a blocked account gets no SMS and can't reset", async () => {
        const { phone } = await registerWithCode();
        db.prepare("UPDATE users SET blocked_at = ? WHERE phone = ?").run(new Date().toISOString(), phone);
        outbox.length = 0;

        const call = client();
        assert.equal((await call("POST", "/auth/send-code", { phone, purpose: "reset" })).status, 200);
        assert.equal(outbox.length, 0);
        const reset = await call("POST", "/auth/reset-password", { phone, code: "123456", newPassword: "brand-new-pass" });
        assert.equal(reset.json.error, "wrongCode");
    });

    test("a sign-up code can't be used to reset a password", async () => {
        const { phone } = await registerWithCode();
        const call = client();
        skipWait(phone);
        // A register code can't even be asked for (the number is taken), so plant one directly
        await call("POST", "/auth/send-code", { phone, purpose: "reset" });
        const resetCode = lastCode(phone)!;
        db.prepare("UPDATE verification_codes SET purpose = 'register' WHERE phone = ? AND used_at IS NULL").run(phone);
        const result = await call("POST", "/auth/reset-password", { phone, code: resetCode, newPassword: "brand-new-pass" });
        assert.equal(result.json.error, "wrongCode");
    });

    test("a temporary password from an admin is replaced too", async () => {
        const { phone } = await registerWithCode();
        db.prepare("UPDATE users SET must_change_password = 1 WHERE phone = ?").run(phone);
        skipWait(phone);
        const call = client();
        await call("POST", "/auth/send-code", { phone, purpose: "reset" });
        await call("POST", "/auth/reset-password", { phone, code: lastCode(phone), newPassword: "brand-new-pass" });
        assert.equal((await client()("POST", "/auth/login", { phone, password: "brand-new-pass" })).status, 200);
    });

    test("numbers outside Iran are told to contact support", async () => {
        const result = await client()("POST", "/auth/send-code", { phone: "+447911123456", purpose: "reset" });
        assert.equal(result.json.error, "smsIranOnly");
    });
});

describe("without an SMS account", () => {
    test("sign-up works without a code and SMS routes are off", async () => {
        const call = client(() => plainBase);
        const phone = newPhone();
        assert.equal((await call("POST", "/auth/register", { name: "T", phone, password: "secret-pass" })).status, 201);
        assert.equal((await call("POST", "/auth/send-code", { phone, purpose: "reset" })).status, 503);
        assert.equal(
            (await call("POST", "/auth/reset-password", { phone, code: "123456", newPassword: "brand-new-pass" })).status,
            503
        );
    });
});

describe("Faraz SMS", () => {
    test("sends the code with the pattern, key and line", async () => {
        let request: { url: string; init: RequestInit } | null = null;
        const sender = createFarazSms({
            apiKey: "test-key",
            patternCode: "PATTERN",
            line: "90008361",
            fetchImpl: (async (url: string, init: RequestInit) => {
                request = { url, init };
                return new Response(JSON.stringify({ status: "success", data: 1 }));
            }) as typeof fetch,
        });

        await sender.sendCode("09121234567", "123456");
        assert.equal(request!.url, "https://api.iranpayamak.com/ws/v1/sms/pattern");
        assert.equal((request!.init.headers as Record<string, string>)["Api-Key"], "test-key");
        assert.deepEqual(JSON.parse(request!.init.body as string), {
            code: "PATTERN",
            recipient: "09121234567",
            attributes: { code: "123456" },
            line_number: "90008361",
            number_format: "english",
        });
    });

    test("fails when Faraz SMS says no", async () => {
        const sender = createFarazSms({
            apiKey: "k",
            patternCode: "P",
            line: "1",
            fetchImpl: (async () =>
                new Response(JSON.stringify({ status: "error", message: "pattern not approved" }), {
                    status: 422,
                })) as unknown as typeof fetch,
        });
        await assert.rejects(sender.sendCode("09121234567", "123456"), /pattern not approved/);
    });
});
