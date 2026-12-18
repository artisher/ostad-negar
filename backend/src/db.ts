import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export type DB = Database.Database;

// Each entry runs once, in order. Add new changes at the end; never edit old ones.
const MIGRATIONS = [
    `
    CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        phone TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL
    );
    CREATE INDEX sessions_user ON sessions(user_id);

    CREATE TABLE students (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        language TEXT NOT NULL,
        level TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX students_user ON students(user_id);

    CREATE TABLE classes (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        language TEXT NOT NULL,
        level TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('private', 'group')),
        location TEXT NOT NULL CHECK (location IN ('online', 'inPerson')),
        meeting_link TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        book TEXT NOT NULL DEFAULT '',
        last_page TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX classes_user ON classes(user_id);

    CREATE TABLE class_students (
        class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        PRIMARY KEY (class_id, student_id)
    );
    CREATE INDEX class_students_student ON class_students(student_id);

    CREATE TABLE class_schedule (
        id INTEGER PRIMARY KEY,
        class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        day TEXT NOT NULL,
        start TEXT NOT NULL,
        end TEXT NOT NULL,
        position INTEGER NOT NULL
    );
    CREATE INDEX class_schedule_class ON class_schedule(class_id);

    CREATE TABLE lessons (
        id INTEGER PRIMARY KEY,
        class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        duration INTEGER NOT NULL,
        topic TEXT NOT NULL,
        homework TEXT NOT NULL DEFAULT '',
        homework_status TEXT NOT NULL CHECK (homework_status IN ('pending', 'completed')),
        last_page TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE (class_id, date)
    );

    CREATE TABLE notes (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
        class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    CREATE INDEX notes_user ON notes(user_id);
    `,
    // Subscriptions. Accounts that already exist get a fresh 14-day trial.
    `
    ALTER TABLE users ADD COLUMN subscription_until TEXT;
    UPDATE users SET subscription_until = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+14 days');

    CREATE TABLE payments (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan TEXT NOT NULL,
        days INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        authority TEXT UNIQUE,
        locale TEXT NOT NULL DEFAULT 'fa',
        status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed')),
        ref_id TEXT,
        card_pan TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        paid_at TEXT
    );
    CREATE INDEX payments_user ON payments(user_id);
    `,
    // Free days given by an admin
    `
    CREATE TABLE subscription_grants (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        days INTEGER NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX subscription_grants_user ON subscription_grants(user_id);
    `,
    // Every time an admin opens or downloads a teacher's data
    `
    CREATE TABLE admin_access_log (
        id INTEGER PRIMARY KEY,
        admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action TEXT NOT NULL CHECK (action IN ('view', 'export')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX admin_access_log_user ON admin_access_log(user_id);
    `,
    // Accounts an admin has blocked, and the history of every block and unblock
    `
    ALTER TABLE users ADD COLUMN blocked_at TEXT;
    ALTER TABLE users ADD COLUMN blocked_reason TEXT NOT NULL DEFAULT '';

    CREATE TABLE account_blocks (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL CHECK (action IN ('block', 'unblock')),
        reason TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX account_blocks_user ON account_blocks(user_id);
    `,
    // Passwords reset by an admin: the teacher must pick a new one at the next sign-in
    `
    ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;

    CREATE TABLE password_resets (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX password_resets_user ON password_resets(user_id);
    `,
    // One-time codes sent by SMS, to prove a phone number belongs to the person
    `
    ALTER TABLE users ADD COLUMN phone_verified_at TEXT;

    CREATE TABLE verification_codes (
        id INTEGER PRIMARY KEY,
        phone TEXT NOT NULL,
        purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset')),
        code_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        ip TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        expires_at TEXT NOT NULL,
        used_at TEXT
    );
    CREATE INDEX verification_codes_phone ON verification_codes(phone, purpose);
    CREATE INDEX verification_codes_created ON verification_codes(created_at);
    `,
    // The languages a teacher teaches (a JSON list), for the daily sentence on the dashboard
    `
    ALTER TABLE users ADD COLUMN teaching_languages TEXT NOT NULL DEFAULT '[]';
    `,
    // Single sessions that will not be held (the weekly schedule stays as it is),
    // and small profile photos
    `
    CREATE TABLE cancelled_sessions (
        class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        start TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (class_id, date, start)
    );

    CREATE TABLE user_photos (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        data BLOB NOT NULL,
        version TEXT NOT NULL
    );
    `,
    // What one session costs this student, in Toman (NULL = not written down)
    `
    ALTER TABLE students ADD COLUMN session_fee INTEGER;
    `,
];

export function openDatabase(file: string): DB {
    if (file !== ":memory:") {
        fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    }

    const db = new Database(file);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    migrate(db);
    return db;
}

function migrate(db: DB) {
    const current = db.pragma("user_version", { simple: true }) as number;

    MIGRATIONS.slice(current).forEach((sql, index) => {
        db.transaction(() => {
            db.exec(sql);
            db.pragma(`user_version = ${current + index + 1}`);
        })();
    });
}
