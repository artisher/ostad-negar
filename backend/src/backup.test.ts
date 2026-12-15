import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import Database from "better-sqlite3";
import { backupDatabase, removeOldBackups } from "./backup.js";
import { openDatabase } from "./db.js";

test("backup is a gzipped, working copy of the database", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ostadnegar-backup-"));
    try {
        const source = path.join(folder, "app.db");
        const db = openDatabase(source);
        db.prepare("INSERT INTO users (phone, name, password_hash) VALUES (?, ?, ?)").run("09120000001", "Test", "x");

        // Taken while the database is still open, like on the server
        const file = await backupDatabase(source, path.join(folder, "backups"), new Date("2026-12-07T23:30:00Z"));
        db.close();
        assert.equal(path.basename(file), "ostadnegar-2026-12-07-2330.db.gz");

        const restored = path.join(folder, "restored.db");
        fs.writeFileSync(restored, zlib.gunzipSync(fs.readFileSync(file)));
        const copy = new Database(restored, { readonly: true });
        assert.deepEqual(copy.prepare("SELECT name FROM users").all(), [{ name: "Test" }]);
        copy.close();
        assert.deepEqual(
            fs.readdirSync(path.join(folder, "backups")),
            ["ostadnegar-2026-12-07-2330.db.gz"],
            "no temporary files are left behind"
        );
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
});

test("old backups are removed, but the newest seven always stay", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ostadnegar-backup-"));
    try {
        const now = Date.now();
        const day = 24 * 60 * 60 * 1000;
        for (let age = 0; age < 40; age += 1) {
            const file = path.join(folder, `ostadnegar-${String(age).padStart(2, "0")}.db.gz`);
            fs.writeFileSync(file, "x");
            fs.utimesSync(file, new Date(now - age * day), new Date(now - age * day));
        }
        fs.writeFileSync(path.join(folder, "notes.txt"), "keep me");

        assert.equal(removeOldBackups(folder, 30, now).length, 9);
        assert.equal(fs.readdirSync(folder).length, 32);

        // Even when every copy is old (backups stopped for a while), the newest seven stay
        assert.equal(removeOldBackups(folder, 30, now + 100 * day).length, 24);
        assert.equal(fs.readdirSync(folder).filter((name) => name.endsWith(".gz")).length, 7);
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
});
