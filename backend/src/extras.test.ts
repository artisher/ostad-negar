import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { type DB, openDatabase } from "./db.js";

let server: Server;
let base: string;
let db: DB;
let phoneCounter = 0;

before(async () => {
    db = openDatabase(":memory:");
    server = createApp(db, { registerLimit: 1000 }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
after(() => {
    server.close();
});

async function teacher() {
    let cookie = "";
    const raw = (method: string, path: string, body?: unknown) =>
        fetch(base + path, {
            method,
            headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), cookie },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    const call = async (method: string, path: string, body?: unknown) => {
        const response = await raw(method, path, body);
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) cookie = setCookie.split(";")[0];
        return { status: response.status, json: await response.json() };
    };
    const phone = `0936${String(1000000 + phoneCounter++).slice(-7)}`;
    assert.equal((await call("POST", "/auth/register", { name: "T", phone, password: "secret-pass" })).status, 201);
    return { call, raw };
}

const sampleClass = {
    name: "A1",
    language: "English",
    level: "A1",
    type: "group",
    location: "online",
    schedule: [{ day: "monday", start: "18:00", end: "19:30" }],
};

describe("cancelling one session", () => {
    test("cancel, bring back, and keep it in backups", async () => {
        const { call } = await teacher();
        const { json } = await call("POST", "/classes", sampleClass);
        const path = `/classes/${json.id}/cancellations/2026-12-21/18:00`;

        assert.deepEqual((await call("PUT", path, {})).json.data.cancellations, [
            { classId: json.id, date: "2026-12-21", start: "18:00" },
        ]);
        // Twice is the same as once, and the weekly schedule is untouched
        const again = await call("PUT", path, {});
        assert.equal(again.json.data.cancellations.length, 1);
        assert.equal(again.json.data.classes[0].schedule.length, 1);

        const backup = (await call("GET", "/export")).json;
        const restored = await call("POST", "/import", backup);
        assert.equal(restored.json.data.cancellations.length, 1);
        const newId = restored.json.data.classes[0].id;
        assert.equal(restored.json.data.cancellations[0].classId, newId);

        // A backup from before this existed still works
        const { cancellations: _gone, ...old } = backup;
        assert.equal((await call("POST", "/import", old)).status, 200);

        const id = (await call("POST", "/classes", sampleClass)).json.id;
        await call("PUT", `/classes/${id}/cancellations/2026-12-21/18:00`, {});
        const back = await call("DELETE", `/classes/${id}/cancellations/2026-12-21/18:00`);
        assert.equal(back.json.data.cancellations.length, 0);
    });

    test("only for your own classes, with a real date and time", async () => {
        const one = await teacher();
        const two = await teacher();
        const { json } = await one.call("POST", "/classes", sampleClass);
        assert.equal((await two.call("PUT", `/classes/${json.id}/cancellations/2026-12-21/18:00`, {})).status, 404);
        assert.equal((await one.call("PUT", `/classes/${json.id}/cancellations/2026-12-21/25:00`, {})).status, 400);
        assert.equal((await one.call("PUT", `/classes/${json.id}/cancellations/tomorrow/18:00`, {})).status, 400);
    });
});

describe("profile photo", () => {
    const jpeg = (bytes: number) => {
        const data = Buffer.alloc(bytes, 1);
        data.set([0xff, 0xd8, 0xff, 0xe0]);
        return data;
    };

    test("save, show only to its owner, replace and remove", async () => {
        const { call, raw } = await teacher();
        const other = await teacher();
        assert.equal((await call("GET", "/auth/me")).json.user.photo, null);

        const image = jpeg(5000);
        const saved = await call("PUT", "/me/photo", { image: image.toString("base64") });
        assert.equal(saved.status, 200);
        assert.ok(saved.json.user.photo);

        const shown = await raw("GET", "/me/photo");
        assert.equal(shown.headers.get("content-type"), "image/jpeg");
        assert.ok(Buffer.from(await shown.arrayBuffer()).equals(image));
        assert.equal((await other.call("GET", "/me/photo")).status, 404);
        assert.equal((await fetch(`${base}/me/photo`)).status, 401);

        assert.equal((await call("DELETE", "/me/photo")).json.user.photo, null);
        assert.equal((await call("GET", "/me/photo")).status, 404);
    });

    test("big files and files that are not photos are refused", async () => {
        const { call } = await teacher();
        const send = (data: Buffer) => call("PUT", "/me/photo", { image: data.toString("base64") });

        const large = await send(jpeg(201 * 1024));
        assert.deepEqual([large.status, large.json.error], [413, "photoTooLarge"]);
        // Far too big: stopped before the whole body is read
        assert.equal((await send(jpeg(3 * 1024 * 1024))).status, 413);

        const svg = await send(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"));
        assert.deepEqual([svg.status, svg.json.error], [400, "photoInvalid"]);
        assert.equal((await call("GET", "/auth/me")).json.user.photo, null);
    });
});

describe("price of a session", () => {
    const student = { name: "Sara", phone: "09120000000", language: "English", level: "A1" };

    test("is optional, can be changed and cleared, and is kept in backups", async () => {
        const { call } = await teacher();
        const { json } = await call("POST", "/students", student);
        assert.equal(json.data.students[0].sessionFee, null);

        const path = `/students/${json.data.students[0].id}`;
        const changed = await call("PUT", path, { ...student, sessionFee: 500000 });
        assert.equal(changed.json.data.students[0].sessionFee, 500000);

        const backup = (await call("GET", "/export")).json;
        const restored = await call("POST", "/import", backup);
        assert.equal(restored.json.data.students[0].sessionFee, 500000);

        const cleared = await call("PUT", `/students/${restored.json.data.students[0].id}`, { ...student, sessionFee: null });
        assert.equal(cleared.json.data.students[0].sessionFee, null);
    });

    test("refuses wrong amounts", async () => {
        const { call } = await teacher();
        for (const sessionFee of [-1, 1.5, "500", 1e12]) {
            assert.equal((await call("POST", "/students", { ...student, sessionFee })).status, 400);
        }
    });
});

test("renaming a student renames only the private classes named after them", async () => {
    const { call } = await teacher();
    const student = { name: "Sara", phone: "09120000000", language: "English", level: "B2" };
    const studentId = (await call("POST", "/students", student)).json.data.students[0].id;
    const day = (name: string) => ({ ...sampleClass, name, studentIds: [studentId] });
    await call("POST", "/classes", { ...day("Sara · English B2"), type: "private" });
    await call("POST", "/classes", { ...day("IELTS Sara"), type: "private" });
    await call("POST", "/classes", day("Sara · group"));

    const { json } = await call("PUT", `/students/${studentId}`, { ...student, name: "Sara Mohammadi" });
    assert.deepEqual(json.data.classes.map((item: { name: string }) => item.name).sort(), [
        "IELTS Sara",
        "Sara Mohammadi · English B2",
        "Sara · group",
    ]);
});

describe("staying signed in", () => {
    const daysLeft = (iso: string) => (Date.parse(iso) - Date.now()) / 86_400_000;

    test("using the app starts the login's time again, at most once a day", async () => {
        const { raw } = await teacher();
        const last = () =>
            db.prepare("SELECT rowid AS id, expires_at FROM sessions ORDER BY rowid DESC").get() as {
                id: number;
                expires_at: string;
            };
        assert.ok(daysLeft(last().expires_at) > 89);
        assert.equal((await raw("GET", "/data")).headers.get("set-cookie"), null);

        const { id } = last();
        const soon = new Date(Date.now() + 2 * 86_400_000).toISOString();
        db.prepare("UPDATE sessions SET expires_at = ? WHERE rowid = ?").run(soon, id);
        const renewed = await raw("GET", "/data");
        assert.equal(renewed.status, 200);
        assert.match(renewed.headers.get("set-cookie") ?? "", /ostadyar_session=.+HttpOnly/);
        assert.ok(daysLeft(last().expires_at) > 89);

        // A login that is already over is not brought back
        db.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE rowid = ?").run(id);
        assert.equal((await raw("GET", "/data")).status, 401);
    });

    test("the public pages can ask whether someone is signed in", async () => {
        const { call } = await teacher();
        assert.deepEqual((await call("GET", "/auth/status")).json, { loggedIn: true });
        await call("POST", "/auth/logout", {});
        assert.deepEqual((await call("GET", "/auth/status")).json, { loggedIn: false });
        assert.deepEqual(await (await fetch(`${base}/auth/status`)).json(), { loggedIn: false });
    });
});
