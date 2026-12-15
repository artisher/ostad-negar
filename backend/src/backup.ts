/**
 * Makes a copy of the database, safe to run while the API is running.
 *
 *   node dist/backup.js
 *
 * Writes backups/ostadnegar-YYYY-MM-DD-HHMM.db.gz next to the database (or in
 * BACKUP_DIR) and removes copies older than BACKUP_KEEP_DAYS (30 by default).
 * On the server cron runs it every night; see deploy/setup-backups.sh.
 */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import zlib from "node:zlib";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const databasePath = path.resolve(process.env.DATABASE_PATH ?? "./data/ostadyar.db");
const backupDir = path.resolve(process.env.BACKUP_DIR ?? path.join(path.dirname(databasePath), "backups"));
const keepDays = Number(process.env.BACKUP_KEEP_DAYS ?? 30);

export async function backupDatabase(source: string, folder: string, now = new Date()) {
    fs.mkdirSync(folder, { recursive: true });
    const stamp = now.toISOString().slice(0, 16).replace("T", "-").replace(":", "");
    const target = path.join(folder, `ostadnegar-${stamp}.db.gz`);
    const temporary = path.join(folder, `.ostadnegar-${stamp}.db`);

    // SQLite's own online backup: a consistent copy even while the API writes
    const db = new Database(source, { readonly: true, fileMustExist: true });
    try {
        await db.backup(temporary);
    } finally {
        db.close();
    }

    // Check the copy opens and is whole before keeping it. A plain journal
    // makes it one self-contained file (no -wal/-shm files next to it).
    const copy = new Database(temporary);
    try {
        copy.pragma("journal_mode = DELETE");
        const result = copy.pragma("integrity_check", { simple: true });
        if (result !== "ok") throw new Error(`Backup failed its check: ${String(result)}`);
    } finally {
        copy.close();
    }

    await pipeline(fs.createReadStream(temporary), zlib.createGzip({ level: 9 }), fs.createWriteStream(`${target}.part`));
    fs.renameSync(`${target}.part`, target);
    fs.rmSync(temporary);
    return target;
}

/** Removes backups older than keepDays, but always leaves the newest few. */
export function removeOldBackups(folder: string, days: number, now = Date.now()) {
    const files = fs
        .readdirSync(folder)
        .filter((name) => /^ostadnegar-.*\.db\.gz$/.test(name))
        .map((name) => ({ name, time: fs.statSync(path.join(folder, name)).mtimeMs }))
        .sort((a, b) => b.time - a.time);

    const removed: string[] = [];
    for (const file of files.slice(7)) {
        if (now - file.time > days * 24 * 60 * 60 * 1000) {
            fs.rmSync(path.join(folder, file.name));
            removed.push(file.name);
        }
    }
    return removed;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isMain) {
    try {
        const file = await backupDatabase(databasePath, backupDir);
        const removed = removeOldBackups(backupDir, keepDays);
        const size = (fs.statSync(file).size / 1024).toFixed(0);
        console.log(`${new Date().toISOString()} backup ok: ${file} (${size} KB)${removed.length ? `, removed ${removed.length} old` : ""}`);
    } catch (error) {
        console.error(`${new Date().toISOString()} backup FAILED:`, error);
        process.exit(1);
    }
}
