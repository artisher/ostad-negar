import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { openDatabase, type DB } from "./db.js";

const ADMIN_PHONE = "09120000001";

let db: DB;
let server: Server;
let base: string;

before(async () => {
    db = openDatabase(":memory:");
    server = createApp(db, { registerLimit: 1000, trialDays: 14, adminPhones: [ADMIN_PHONE] }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => {
    server.close();
});

async function signUp(phone: string, name: string) {
    let cookie = "";
    const call = async (method: string, path: string, body?: unknown) => {
        const response = await fetch(base + path, {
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
    const result = await call("POST", "/auth/register", { name, phone, password: "secret-pass" });
    assert.equal(result.status, 201);
    return { call, user: result.json.user };
}

const daysLeft = (until: string) => Math.round((new Date(until).getTime() - Date.now()) / 86_400_000);

describe("prices on the home page", () => {
    test("are public", async () => {
        const response = await fetch(`${base}/plans`);
        const json = await response.json();
        assert.equal(response.status, 200);
        assert.equal(json.trialDays, 14);
        assert.deepEqual(
            json.plans.map((plan: { price: number }) => plan.price),
            [348_000, 930_000, 1_700_000]
        );
    });
});

describe("admin panel", () => {
    test("only the numbers in the admin list can open it", async () => {
        const admin = await signUp(ADMIN_PHONE, "Admin");
        const teacher = await signUp("09120000002", "Teacher");

        assert.equal(admin.user.isAdmin, true);
        assert.equal(teacher.user.isAdmin, false);
        assert.equal((await admin.call("GET", "/auth/me")).json.user.isAdmin, true);

        assert.equal((await admin.call("GET", "/admin/overview")).status, 200);
        assert.equal((await teacher.call("GET", "/admin/overview")).status, 404);
        assert.equal(
            (await teacher.call("POST", `/admin/teachers/${teacher.user.id}/grant`, { days: 30 })).status,
            404
        );
        assert.equal((await fetch(`${base}/admin/overview`)).status, 401);
    });

    test("shows teachers, their status and payments", async () => {
        const teacher = await signUp("09120000003", "Sara");
        await teacher.call("POST", "/students", { name: "Ali", language: "English", level: "A1" });

        // One paid payment and one expired teacher, written straight into the database
        db.prepare(
            "INSERT INTO payments (user_id, plan, days, amount, status, ref_id, paid_at) VALUES (?, '3m', 90, 9300000, 'paid', '123', ?)"
        ).run(teacher.user.id, new Date().toISOString());
        db.prepare("UPDATE users SET subscription_until = '2000-01-01T00:00:00.000Z' WHERE phone = '09120000002'").run();

        const login = await fetch(`${base}/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone: ADMIN_PHONE, password: "secret-pass" }),
        });
        const cookie = login.headers.get("set-cookie")!.split(";")[0];
        const overview = await (await fetch(`${base}/admin/overview`, { headers: { cookie } })).json();

        assert.equal(overview.stats.teachers, 3);
        assert.equal(overview.stats.paid, 1);
        assert.equal(overview.stats.trial, 1);
        assert.equal(overview.stats.expired, 1);
        assert.equal(overview.stats.revenueTotal, 930_000);
        assert.equal(overview.stats.revenueThisMonth, 930_000);

        const sara = overview.teachers.find((item: { name: string }) => item.name === "Sara");
        assert.equal(sara.status, "paid");
        assert.equal(sara.totalPaid, 930_000);
        assert.equal(sara.students, 1);
        assert.equal(overview.payments[0].teacherName, "Sara");
        assert.equal(overview.payments[0].price, 930_000);
    });

    test("can give free days", async () => {
        const target = await signUp("09120000010", "Reza");
        assert.equal(target.user.isAdmin, false);

        const login = await fetch(`${base}/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone: ADMIN_PHONE, password: "secret-pass" }),
        });
        const cookie = login.headers.get("set-cookie")!.split(";")[0];
        const grant = (id: number, body: unknown) =>
            fetch(`${base}/admin/teachers/${id}/grant`, {
                method: "POST",
                headers: { "content-type": "application/json", cookie },
                body: JSON.stringify(body),
            });

        // Still in trial (14 days left): 10 more are added on top
        let response = await grant(target.user.id, { days: 10, note: "Support" });
        assert.equal(response.status, 200);
        let overview = await response.json();
        let teacher = overview.teachers.find((item: { id: number }) => item.id === target.user.id);
        assert.equal(daysLeft(teacher.subscriptionUntil), 24);
        assert.equal(overview.grants[0].note, "Support");
        assert.equal(overview.grants[0].days, 10);

        // Expired: counted from today
        db.prepare("UPDATE users SET subscription_until = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(target.user.id);
        overview = await (await grant(target.user.id, { days: 7 })).json();
        teacher = overview.teachers.find((item: { id: number }) => item.id === target.user.id);
        assert.equal(daysLeft(teacher.subscriptionUntil), 7);
        assert.equal(teacher.status, "trial");

        assert.equal((await grant(target.user.id, { days: 0 })).status, 400);
        assert.equal((await grant(target.user.id, { days: 36_501 })).status, 400);
        assert.equal((await grant(target.user.id, { days: 1000 })).status, 200);
        assert.equal((await grant(99999, { days: 5 })).status, 404);
    });
});

describe("looking into one teacher's account", () => {
    async function adminCookie() {
        const login = await fetch(`${base}/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone: ADMIN_PHONE, password: "secret-pass" }),
        });
        return login.headers.get("set-cookie")!.split(";")[0];
    }

    test("shows their students, classes, lessons and notes, and logs each look", async () => {
        const teacher = await signUp("09120000020", "Nima");
        const student = await teacher.call("POST", "/students", { name: "Ali", language: "English", level: "A1" });
        const created = await teacher.call("POST", "/classes", {
            name: "English A1",
            language: "English",
            level: "A1",
            type: "private",
            location: "online",
            studentIds: [student.json.id],
            schedule: [{ day: "monday", start: "10:00", end: "11:00" }],
        });
        await teacher.call("PUT", `/classes/${created.json.id}/lessons/2026-12-01`, {
            duration: 60,
            topic: "Unit 1",
            homework: "Page 10",
            lastPage: "10",
        });
        await teacher.call("POST", "/notes", { title: "Needs help" });

        const cookie = await adminCookie();
        const open = () => fetch(`${base}/admin/teachers/${teacher.user.id}`, { headers: { cookie } });

        let response = await open();
        assert.equal(response.status, 200);
        let detail = await response.json();
        assert.equal(detail.teacher.name, "Nima");
        assert.equal(detail.data.students[0].name, "Ali");
        assert.deepEqual(detail.data.classes[0].studentIds, [student.json.id]);
        assert.equal(detail.data.lessons[0].topic, "Unit 1");
        assert.equal(detail.data.notes[0].title, "Needs help");
        assert.equal(detail.accessLog.length, 1);
        assert.equal(detail.accessLog[0].action, "view");
        assert.equal(detail.accessLog[0].adminName, "Admin");

        const backup = await fetch(`${base}/admin/teachers/${teacher.user.id}/export`, { headers: { cookie } });
        assert.equal(backup.status, 200);
        const file = await backup.json();
        assert.equal(file.app, "ostadyar");
        assert.equal(file.students.length, 1);
        assert.equal(file.lessons.length, 1);

        response = await open();
        detail = await response.json();
        assert.deepEqual(
            detail.accessLog.map((entry: { action: string }) => entry.action),
            ["view", "export", "view"]
        );

        // Looking changes nothing for the teacher
        const own = await teacher.call("GET", "/data");
        assert.equal(own.json.data.students.length, 1);
    });

    test("is for admins only, and unknown teachers are not found", async () => {
        const teacher = await signUp("09120000021", "Other");
        assert.equal((await teacher.call("GET", `/admin/teachers/${teacher.user.id}`)).status, 404);
        assert.equal((await teacher.call("GET", `/admin/teachers/${teacher.user.id}/export`)).status, 404);

        const cookie = await adminCookie();
        assert.equal((await fetch(`${base}/admin/teachers/99999`, { headers: { cookie } })).status, 404);
        assert.equal((await fetch(`${base}/admin/teachers/99999/export`, { headers: { cookie } })).status, 404);
    });
});

describe("blocking a teacher", () => {
    async function login(phone: string, password = "secret-pass") {
        const response = await fetch(`${base}/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone, password }),
        });
        return { status: response.status, json: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
    }

    async function asAdmin() {
        const { cookie } = await login(ADMIN_PHONE);
        return (id: number, body: unknown) =>
            fetch(`${base}/admin/teachers/${id}/block`, {
                method: "POST",
                headers: { "content-type": "application/json", cookie: cookie! },
                body: JSON.stringify(body),
            });
    }

    test("signs them out everywhere and stops them signing in, keeping their data", async () => {
        const teacher = await signUp("09120000030", "Blocked");
        await teacher.call("POST", "/students", { name: "Ali", language: "English", level: "A1" });
        const otherDevice = await login("09120000030");
        assert.equal(otherDevice.status, 200);

        const block = await asAdmin();
        let response = await block(teacher.user.id, { blocked: true, reason: "Spam" });
        assert.equal(response.status, 200);
        let result = await response.json();
        assert.ok(result.teacher.blockedAt);
        assert.equal(result.teacher.blockedReason, "Spam");
        assert.deepEqual(
            result.blocks.map((entry: { action: string; adminName: string }) => [entry.action, entry.adminName]),
            [["block", "Admin"]]
        );

        // Both devices are signed out at once
        assert.equal((await teacher.call("GET", "/auth/me")).status, 401);
        assert.equal(
            (await fetch(`${base}/data`, { headers: { cookie: otherDevice.cookie! } })).status,
            401
        );

        // The right password says the account is blocked; a wrong one says nothing more
        const blockedLogin = await login("09120000030");
        assert.equal(blockedLogin.status, 403);
        assert.equal(blockedLogin.json.error, "accountBlocked");
        assert.equal(blockedLogin.cookie, undefined);
        assert.equal((await login("09120000030", "wrong-pass")).status, 401);

        // Shown in the panel; blocking again changes nothing
        const { cookie } = await login(ADMIN_PHONE);
        const overview = await (await fetch(`${base}/admin/overview`, { headers: { cookie: cookie! } })).json();
        assert.ok(overview.stats.blocked >= 1);
        assert.equal(
            overview.teachers.find((item: { id: number }) => item.id === teacher.user.id).blockedReason,
            "Spam"
        );
        result = await (await block(teacher.user.id, { blocked: true })).json();
        assert.equal(result.blocks.length, 1);

        // Unblocked: they can sign in again and everything is still there
        response = await block(teacher.user.id, { blocked: false });
        result = await response.json();
        assert.equal(result.teacher.blockedAt, null);
        assert.equal(result.teacher.blockedReason, "");
        assert.deepEqual(
            result.blocks.map((entry: { action: string }) => entry.action),
            ["unblock", "block"]
        );
        const back = await login("09120000030");
        assert.equal(back.status, 200);
        const own = await (await fetch(`${base}/data`, { headers: { cookie: back.cookie! } })).json();
        assert.equal(own.data.students.length, 1);
    });

    test("admins can't be blocked, and only admins can block", async () => {
        const block = await asAdmin();
        const admin = await login(ADMIN_PHONE);
        const self = await (await block(admin.json.user.id, { blocked: true })).json();
        assert.equal(self.error, "cannotBlockAdmin");

        const teacher = await signUp("09120000031", "Someone");
        assert.equal((await teacher.call("POST", `/admin/teachers/${teacher.user.id}/block`, { blocked: true })).status, 404);
        assert.equal((await block(99999, { blocked: true })).status, 404);
        assert.equal((await block(teacher.user.id, { blocked: "yes" })).status, 400);
        assert.equal((await block(teacher.user.id, { blocked: true, reason: "x".repeat(201) })).status, 400);
    });
});

describe("resetting a teacher's password", () => {
    const post = async (path: string, body: unknown, cookie?: string) => {
        const response = await fetch(base + path, {
            method: "POST",
            headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
            body: JSON.stringify(body),
        });
        return { status: response.status, json: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
    };
    const adminCookie = async () => (await post("/auth/login", { phone: ADMIN_PHONE, password: "secret-pass" })).cookie!;

    test("gives a one-time password that only lets the teacher choose a new one", async () => {
        const teacher = await signUp("09120000040", "Forgetful");
        await teacher.call("POST", "/students", { name: "Ali", language: "English", level: "A1" });
        const cookie = await adminCookie();

        const reset = await post(`/admin/teachers/${teacher.user.id}/reset-password`, {}, cookie);
        assert.equal(reset.status, 200);
        const temporary: string = reset.json.password;
        assert.match(temporary, /^[a-z2-9]{10}$/);
        assert.equal(reset.json.teacher.mustChangePassword, true);
        assert.equal(reset.json.passwordResets[0].adminName, "Admin");

        // Signed out everywhere, and the old password no longer works
        assert.equal((await teacher.call("GET", "/auth/me")).status, 401);
        assert.equal((await post("/auth/login", { phone: "09120000040", password: "secret-pass" })).status, 401);

        // The temporary password doesn't open the account by itself
        const withTemporary = await post("/auth/login", { phone: "09120000040", password: temporary });
        assert.equal(withTemporary.status, 403);
        assert.equal(withTemporary.json.error, "passwordChangeRequired");
        assert.equal(withTemporary.cookie, undefined);

        const choose = (password: string, newPassword: string) =>
            post("/auth/new-password", { phone: "09120000040", password, newPassword });
        assert.equal((await choose("wrong-temporary", "brand-new-pass")).status, 401);
        assert.equal((await choose(temporary, "short")).json.details[0].message, "passwordTooShort");
        assert.equal((await choose(temporary, temporary)).json.error, "samePassword");

        const chosen = await choose(temporary, "brand-new-pass");
        assert.equal(chosen.status, 200);
        assert.equal(chosen.json.user.name, "Forgetful");
        const own = await (await fetch(`${base}/data`, { headers: { cookie: chosen.cookie! } })).json();
        assert.equal(own.data.students.length, 1);

        // Now only the new password works, and the one-time step is closed
        assert.equal((await post("/auth/login", { phone: "09120000040", password: temporary })).status, 401);
        assert.equal((await post("/auth/login", { phone: "09120000040", password: "brand-new-pass" })).status, 200);
        assert.equal((await choose("brand-new-pass", "another-new-pass")).status, 400);

        const detail = await (await fetch(`${base}/admin/teachers/${teacher.user.id}`, { headers: { cookie } })).json();
        assert.equal(detail.teacher.mustChangePassword, false);
        assert.equal(detail.passwordResets.length, 1);
    });

    test("is for admins only, and not for admin accounts", async () => {
        const cookie = await adminCookie();
        const me = await (await fetch(`${base}/auth/me`, { headers: { cookie } })).json();
        assert.equal((await post(`/admin/teachers/${me.user.id}/reset-password`, {}, cookie)).json.error, "cannotResetAdmin");
        assert.equal((await post("/admin/teachers/99999/reset-password", {}, cookie)).status, 404);

        const teacher = await signUp("09120000041", "Curious");
        assert.equal((await teacher.call("POST", `/admin/teachers/${teacher.user.id}/reset-password`, {})).status, 404);
        // Their password is unchanged
        assert.equal((await post("/auth/login", { phone: "09120000041", password: "secret-pass" })).status, 200);
    });
});
