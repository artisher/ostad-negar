import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { normalizePhone } from "./validation.js";

let server: Server;
let base: string;

before(async () => {
    const app = createApp(openDatabase(":memory:"), { registerLimit: 1000 });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => {
    server.close();
});

/** A tiny client that keeps its own login cookie, like one browser. */
function client() {
    let cookie = "";

    return async function call(method: string, path: string, body?: unknown) {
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
        const json = await response.json();
        return { status: response.status, json };
    };
}

let phoneCounter = 0;
const newPhone = () => `0912${String(1000000 + phoneCounter++).slice(-7)}`;

async function registeredClient(name = "Teacher") {
    const call = client();
    const phone = newPhone();
    const result = await call("POST", "/auth/register", { name, phone, password: "secret-pass" });
    assert.equal(result.status, 201);
    return { call, phone };
}

const sampleClass = (studentIds: number[] = []) => ({
    name: "English B2",
    language: "English",
    level: "B2",
    type: "group",
    location: "online",
    meetingLink: "meet.google.com/abc",
    studentIds,
    schedule: [
        { day: "saturday", start: "10:00", end: "11:00" },
        { day: "saturday", start: "14:00", end: "15:00" },
    ],
});

describe("phone numbers", () => {
    test("accepts the usual Iranian formats", () => {
        for (const input of ["09121234567", "+989121234567", "00989121234567", "9121234567", "۰۹۱۲ ۱۲۳ ۴۵۶۷"]) {
            assert.equal(normalizePhone(input), "09121234567", input);
        }
    });

    test("keeps other countries and rejects junk", () => {
        assert.equal(normalizePhone("+44 7700 900123"), "+447700900123");
        assert.equal(normalizePhone("12345"), null);
        assert.equal(normalizePhone("hello"), null);
    });
});

describe("auth", () => {
    test("register, me, logout, login", async () => {
        const call = client();
        const phone = newPhone();

        const registered = await call("POST", "/auth/register", { name: "Matin", phone, password: "secret-pass" });
        assert.equal(registered.status, 201);
        assert.equal(registered.json.user.name, "Matin");

        assert.equal((await call("GET", "/auth/me")).json.user.phone, phone);

        await call("POST", "/auth/logout", {});
        assert.equal((await call("GET", "/auth/me")).status, 401);

        // Same number typed differently still logs in
        const login = await call("POST", "/auth/login", { phone: `+98${phone.slice(1)}`, password: "secret-pass" });
        assert.equal(login.status, 200);
        assert.equal((await call("GET", "/auth/me")).status, 200);
    });

    test("rejects duplicates, short passwords and wrong passwords", async () => {
        const { phone } = await registeredClient();
        const call = client();

        assert.equal((await call("POST", "/auth/register", { name: "X", phone, password: "secret-pass" })).status, 409);
        const short = await call("POST", "/auth/register", { name: "X", phone: newPhone(), password: "123" });
        assert.equal(short.status, 400);
        assert.equal(short.json.details[0].message, "passwordTooShort");

        const wrong = await call("POST", "/auth/login", { phone, password: "wrong-pass" });
        assert.equal(wrong.status, 401);
        assert.equal(wrong.json.error, "wrongCredentials");
        // Unknown numbers get the same answer
        assert.equal((await call("POST", "/auth/login", { phone: newPhone(), password: "x" })).json.error, "wrongCredentials");
    });

    test("locks a phone number after too many wrong passwords", async () => {
        const { phone } = await registeredClient();
        const call = client();
        let last = 0;
        for (let i = 0; i < 11; i++) {
            last = (await call("POST", "/auth/login", { phone, password: "wrong-pass" })).status;
        }
        assert.equal(last, 429);
    });

    test("data needs a login and non-JSON changes are refused", async () => {
        assert.equal((await client()("GET", "/data")).status, 401);

        const response = await fetch(`${base}/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: "phone=09121234567&password=x",
        });
        assert.equal(response.status, 415);
    });

    test("changing the password signs out other devices", async () => {
        const { call, phone } = await registeredClient();
        const other = client();
        await other("POST", "/auth/login", { phone, password: "secret-pass" });

        const wrong = await call("POST", "/me/password", { currentPassword: "nope", newPassword: "another-pass" });
        assert.equal(wrong.status, 400);

        const changed = await call("POST", "/me/password", { currentPassword: "secret-pass", newPassword: "another-pass" });
        assert.equal(changed.status, 200);
        assert.equal((await call("GET", "/auth/me")).status, 200);
        assert.equal((await other("GET", "/auth/me")).status, 401);
    });
});

describe("teaching languages", () => {
    test("are saved at sign-up and can be changed later", async () => {
        const call = client();
        const registered = await call("POST", "/auth/register", {
            name: "Lena",
            phone: newPhone(),
            password: "secret-pass",
            languages: ["German", "English", "German"],
        });
        assert.equal(registered.status, 201);
        assert.deepEqual(registered.json.user.languages, ["German", "English"]);

        const changed = await call("PATCH", "/me", { languages: ["French"] });
        assert.equal(changed.status, 200);
        assert.deepEqual(changed.json.user.languages, ["French"]);
        // Changing only the languages keeps the name
        assert.equal(changed.json.user.name, "Lena");
        assert.deepEqual((await call("GET", "/auth/me")).json.user.languages, ["French"]);
    });

    test("must be from the list and not empty", async () => {
        const { call } = await registeredClient();
        assert.deepEqual((await call("GET", "/auth/me")).json.user.languages, []);
        assert.equal((await call("PATCH", "/me", { languages: [] })).status, 400);
        assert.equal((await call("PATCH", "/me", { languages: ["Klingon"] })).status, 400);
    });
});

describe("teaching data", () => {
    test("students and classes", async () => {
        const { call } = await registeredClient();

        const ali = await call("POST", "/students", { name: "Ali", phone: "0912", language: "English", level: "B2" });
        assert.equal(ali.status, 201);
        const sara = await call("POST", "/students", { name: "Sara", language: "English", level: "B2" });

        const created = await call("POST", "/classes", sampleClass([ali.json.id, sara.json.id]));
        assert.equal(created.status, 201);
        const saved = created.json.data.classes[0];
        assert.deepEqual(saved.studentIds, [ali.json.id, sara.json.id]);
        assert.equal(saved.schedule.length, 2);

        // Deactivating a student takes them out of the class
        const after = await call("PATCH", `/students/${ali.json.id}/status`, { status: "inactive" });
        assert.deepEqual(after.json.data.classes[0].studentIds, [sara.json.id]);

        // Deleting a student removes them everywhere
        const deleted = await call("DELETE", `/students/${sara.json.id}`);
        assert.deepEqual(deleted.json.data.classes[0].studentIds, []);
        assert.equal(deleted.json.data.students.length, 1);
    });

    test("validates classes", async () => {
        const { call } = await registeredClient();
        const a = await call("POST", "/students", { name: "A", language: "English", level: "A1" });
        const b = await call("POST", "/students", { name: "B", language: "English", level: "A1" });

        const privateTwo = await call("POST", "/classes", { ...sampleClass([a.json.id, b.json.id]), type: "private" });
        assert.equal(privateTwo.status, 400);

        const badTime = await call("POST", "/classes", {
            ...sampleClass(),
            schedule: [{ day: "monday", start: "11:00", end: "10:00" }],
        });
        assert.equal(badTime.status, 400);
    });

    test("teachers cannot see or change each other's data", async () => {
        const first = await registeredClient("First");
        const second = await registeredClient("Second");

        const student = await first.call("POST", "/students", { name: "Private", language: "English", level: "A1" });
        const teachingClass = await first.call("POST", "/classes", sampleClass());

        const seen = await second.call("GET", "/data");
        assert.equal(seen.json.data.students.length, 0);
        assert.equal(seen.json.data.classes.length, 0);

        assert.equal((await second.call("DELETE", `/students/${student.json.id}`)).status, 404);
        assert.equal((await second.call("PUT", `/classes/${teachingClass.json.id}`, sampleClass())).status, 404);
        // Can't add someone else's student to your own class
        assert.equal((await second.call("POST", "/classes", sampleClass([student.json.id]))).status, 400);
        assert.equal(
            (await second.call("PUT", `/classes/${teachingClass.json.id}/lessons/2026-12-01`, { duration: 60, topic: "x" }))
                .status,
            404
        );
    });

    test("a lesson report needs only the page and homework", async () => {
        const { call } = await registeredClient();
        const created = await call("POST", "/classes", sampleClass());
        const saved = await call("PUT", `/classes/${created.json.id}/lessons/2026-12-02`, {
            duration: 60,
            homework: "Workbook p. 12",
            lastPage: "52",
        });
        assert.equal(saved.status, 200);
        assert.equal(saved.json.data.lessons[0].topic, "");
        assert.equal(saved.json.data.classes[0].lastPage, "52");

        // Nothing filled in still records that the class was held
        const empty = await call("PUT", `/classes/${created.json.id}/lessons/2026-12-03`, { duration: 60 });
        assert.equal(empty.status, 200);
    });

    test("lesson reports and homework", async () => {
        const { call } = await registeredClient();
        const created = await call("POST", "/classes", sampleClass());
        const classId = created.json.id;

        const first = await call("PUT", `/classes/${classId}/lessons/2026-12-01`, {
            duration: 60,
            topic: "Unit 4",
            homework: "Page 41",
            lastPage: "40",
        });
        assert.equal(first.status, 200);
        const lesson = first.json.data.lessons[0];
        assert.equal(lesson.homeworkStatus, "pending");
        assert.equal(first.json.data.classes[0].lastPage, "40");

        const done = await call("PATCH", `/lessons/${lesson.id}/homework`, { homeworkStatus: "completed" });
        assert.equal(done.json.data.lessons[0].homeworkStatus, "completed");

        // Editing only the topic keeps "done"; replacing the report for the same date doesn't duplicate it
        const edited = await call("PUT", `/classes/${classId}/lessons/2026-12-01`, {
            duration: 60,
            topic: "Unit 4 and 5",
            homework: "Page 41",
            lastPage: "40",
        });
        assert.equal(edited.json.data.lessons.length, 1);
        assert.equal(edited.json.data.lessons[0].homeworkStatus, "completed");

        // An older report doesn't move the class's last page back
        const older = await call("PUT", `/classes/${classId}/lessons/2026-11-20`, {
            duration: 60,
            topic: "Unit 3",
            lastPage: "30",
        });
        assert.equal(older.json.data.classes[0].lastPage, "40");

        const removed = await call("DELETE", `/classes/${classId}`);
        assert.equal(removed.json.data.lessons.length, 0);
    });

    test("notes keep their text when the linked student is deleted", async () => {
        const { call } = await registeredClient();
        const student = await call("POST", "/students", { name: "Ali", language: "English", level: "B2" });
        const note = await call("POST", "/notes", { title: "Idea", body: "Text", studentId: student.json.id });
        assert.equal(note.status, 201);

        const pinned = await call("PATCH", `/notes/${note.json.id}`, { pinned: true });
        assert.equal(pinned.json.data.notes[0].pinned, true);

        const afterDelete = await call("DELETE", `/students/${student.json.id}`);
        assert.equal(afterDelete.json.data.notes[0].studentId, null);
        assert.equal(afterDelete.json.data.notes[0].title, "Idea");
    });

    test("export and import a backup", async () => {
        const source = await registeredClient();
        const student = await source.call("POST", "/students", { name: "Ali", language: "English", level: "B2" });
        const created = await source.call("POST", "/classes", sampleClass([student.json.id]));
        await source.call("PUT", `/classes/${created.json.id}/lessons/2026-12-01`, { duration: 60, topic: "Unit 1" });
        await source.call("POST", "/notes", { title: "Note", studentId: student.json.id, classId: created.json.id });

        const backup = (await source.call("GET", "/export")).json;
        assert.equal(backup.app, "ostadyar");

        const target = await registeredClient();
        await target.call("POST", "/students", { name: "Will be replaced", language: "English", level: "A1" });
        const imported = await target.call("POST", "/import", backup);
        assert.equal(imported.status, 200);

        const { students, classes, lessons, notes } = imported.json.data;
        assert.deepEqual(students.map((s: { name: string }) => s.name), ["Ali"]);
        assert.deepEqual(classes[0].studentIds, [students[0].id]);
        assert.equal(lessons[0].classId, classes[0].id);
        assert.equal(notes[0].studentId, students[0].id);

        const reset = await target.call("DELETE", "/data");
        assert.equal(reset.json.data.students.length, 0);
    });
});

describe("page crash reports", () => {
    test("are written to the log on one line, and answer with no content", async () => {
        const logged: string[] = [];
        const original = console.error;
        console.error = (...args: unknown[]) => void logged.push(args.join(" "));
        try {
            const response = await fetch(base + "/client-errors", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ message: "boom\nsecond line", path: "/fa/students", digest: "123" }),
            });
            assert.equal(response.status, 204);
        } finally {
            console.error = original;
        }
        assert.deepEqual(logged, ["Client error on /fa/students: boom second line (digest 123)"]);
    });
});
