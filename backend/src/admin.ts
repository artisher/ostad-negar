import type { DB } from "./db.js";
import { getAllData } from "./data.js";

const DAY = 24 * 60 * 60 * 1000;

export type TeacherStatus = "paid" | "trial" | "expired";

/** Teachers with their subscription status and totals (one teacher when `id` is given). */
function listTeachers(db: DB, now: Date, id?: number) {
    const nowText = now.toISOString();
    return (
        db
            .prepare(
                `SELECT u.id, u.name, u.phone, u.created_at, u.subscription_until, u.blocked_at, u.blocked_reason, u.must_change_password,
                    (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.user_id = u.id AND p.status = 'paid') AS paid_total,
                    (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id AND p.status = 'paid') AS paid_count,
                    (SELECT COUNT(*) FROM students s WHERE s.user_id = u.id) AS student_count,
                    (SELECT COUNT(*) FROM classes c WHERE c.user_id = u.id) AS class_count
                 FROM users u ${id === undefined ? "" : "WHERE u.id = ?"} ORDER BY u.id DESC`
            )
            .all(...(id === undefined ? [] : [id])) as {
            id: number;
            name: string;
            phone: string;
            created_at: string;
            subscription_until: string | null;
            blocked_at: string | null;
            blocked_reason: string;
            must_change_password: number;
            paid_total: number;
            paid_count: number;
            student_count: number;
            class_count: number;
        }[]
    ).map((row) => {
        const active = row.subscription_until !== null && row.subscription_until > nowText;
        const status: TeacherStatus = !active ? "expired" : row.paid_count > 0 ? "paid" : "trial";
        return {
            id: row.id,
            name: row.name,
            phone: row.phone,
            createdAt: row.created_at,
            subscriptionUntil: row.subscription_until,
            status,
            blockedAt: row.blocked_at,
            blockedReason: row.blocked_reason,
            /** Has a temporary password from an admin and hasn't chosen their own yet */
            mustChangePassword: row.must_change_password === 1,
            totalPaid: row.paid_total / 10,
            students: row.student_count,
            classes: row.class_count,
        };
    });
}

function listPayments(db: DB, userId?: number) {
    return (
        db
            .prepare(
                `SELECT p.id, p.user_id, u.name, u.phone, p.plan, p.amount, p.status, p.ref_id, p.card_pan, p.created_at, p.paid_at
                 FROM payments p JOIN users u ON u.id = p.user_id
                 ${userId === undefined ? "" : "WHERE p.user_id = ?"}
                 ORDER BY p.id DESC LIMIT 300`
            )
            .all(...(userId === undefined ? [] : [userId])) as {
            id: number;
            user_id: number;
            name: string;
            phone: string;
            plan: string;
            amount: number;
            status: "pending" | "paid" | "failed";
            ref_id: string | null;
            card_pan: string | null;
            created_at: string;
            paid_at: string | null;
        }[]
    ).map((row) => ({
        id: row.id,
        teacherId: row.user_id,
        teacherName: row.name,
        teacherPhone: row.phone,
        plan: row.plan,
        price: row.amount / 10,
        status: row.status,
        refId: row.ref_id,
        cardPan: row.card_pan,
        createdAt: row.created_at,
        paidAt: row.paid_at,
    }));
}

function listGrants(db: DB, userId?: number) {
    return (
        db
            .prepare(
                `SELECT g.id, g.user_id, u.name, g.days, g.note, g.created_at
                 FROM subscription_grants g JOIN users u ON u.id = g.user_id
                 ${userId === undefined ? "" : "WHERE g.user_id = ?"}
                 ORDER BY g.id DESC LIMIT 100`
            )
            .all(...(userId === undefined ? [] : [userId])) as {
            id: number;
            user_id: number;
            name: string;
            days: number;
            note: string;
            created_at: string;
        }[]
    ).map((row) => ({
        id: row.id,
        teacherId: row.user_id,
        teacherName: row.name,
        days: row.days,
        note: row.note,
        createdAt: row.created_at,
    }));
}

/** Everything the admin panel shows, in one go. */
export function getOverview(db: DB, now = new Date()) {
    const monthAgo = new Date(now.getTime() - 30 * DAY).toISOString();
    const teachers = listTeachers(db, now);
    const payments = listPayments(db);

    const revenue = db
        .prepare(
            `SELECT COALESCE(SUM(amount), 0) AS total,
                COALESCE(SUM(CASE WHEN paid_at > ? THEN amount END), 0) AS month
             FROM payments WHERE status = 'paid'`
        )
        .get(monthAgo) as { total: number; month: number };

    return {
        stats: {
            teachers: teachers.length,
            newThisMonth: teachers.filter((teacher) => teacher.createdAt > monthAgo).length,
            paid: teachers.filter((teacher) => teacher.status === "paid").length,
            trial: teachers.filter((teacher) => teacher.status === "trial").length,
            expired: teachers.filter((teacher) => teacher.status === "expired").length,
            blocked: teachers.filter((teacher) => teacher.blockedAt !== null).length,
            revenueTotal: revenue.total / 10,
            revenueThisMonth: revenue.month / 10,
        },
        teachers,
        payments,
        grants: listGrants(db),
    };
}

/** One teacher's account and all their teaching data, for fixing problems. Logged. */
export function getTeacherDetail(db: DB, userId: number, adminId: number, now = new Date()) {
    const teacher = listTeachers(db, now, userId)[0];
    if (!teacher) return null;

    logAccess(db, adminId, userId, "view");
    const accessLog = (
        db
            .prepare(
                `SELECT l.id, l.action, l.created_at, a.name AS admin_name
                 FROM admin_access_log l LEFT JOIN users a ON a.id = l.admin_id
                 WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 50`
            )
            .all(userId) as { id: number; action: "view" | "export"; created_at: string; admin_name: string | null }[]
    ).map((row) => ({ id: row.id, action: row.action, adminName: row.admin_name, createdAt: row.created_at }));

    return {
        teacher,
        data: getAllData(db, userId),
        payments: listPayments(db, userId),
        grants: listGrants(db, userId),
        accessLog,
        blocks: listBlocks(db, userId),
        passwordResets: listPasswordResets(db, userId),
    };
}

/** The same backup file the teacher can download from their settings. Logged. */
export function exportTeacher(db: DB, userId: number, adminId: number) {
    if (!db.prepare("SELECT 1 FROM users WHERE id = ?").get(userId)) return null;
    logAccess(db, adminId, userId, "export");
    return { app: "ostadyar", version: 2, ...getAllData(db, userId) };
}

function logAccess(db: DB, adminId: number, userId: number, action: "view" | "export") {
    db.prepare("INSERT INTO admin_access_log (admin_id, user_id, action) VALUES (?, ?, ?)").run(adminId, userId, action);
}

/**
 * Gives a teacher free days (e.g. for support), counted from the end of
 * their current subscription, or from now if it has already ended.
 */
export function grantDays(db: DB, userId: number, adminId: number, days: number, note: string, now = new Date()) {
    return db.transaction(() => {
        const row = db.prepare("SELECT subscription_until FROM users WHERE id = ?").get(userId) as
            | { subscription_until: string | null }
            | undefined;
        if (!row) return false;

        const current = row.subscription_until ? new Date(row.subscription_until) : null;
        const start = current && current > now ? current : now;
        db.prepare("UPDATE users SET subscription_until = ? WHERE id = ?").run(
            new Date(start.getTime() + days * DAY).toISOString(),
            userId
        );
        db.prepare("INSERT INTO subscription_grants (user_id, admin_id, days, note) VALUES (?, ?, ?, ?)").run(
            userId,
            adminId,
            days,
            note
        );
        return true;
    })();
}

/** One teacher, as the admin panel lists them. */
export function getTeacher(db: DB, userId: number, now = new Date()) {
    return listTeachers(db, now, userId)[0] ?? null;
}

/** Every time the account was blocked or unblocked, newest first. */
export function listBlocks(db: DB, userId: number) {
    return (
        db
            .prepare(
                `SELECT b.id, b.action, b.reason, b.created_at, a.name AS admin_name
                 FROM account_blocks b LEFT JOIN users a ON a.id = b.admin_id
                 WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 50`
            )
            .all(userId) as {
            id: number;
            action: "block" | "unblock";
            reason: string;
            created_at: string;
            admin_name: string | null;
        }[]
    ).map((row) => ({
        id: row.id,
        action: row.action,
        reason: row.reason,
        adminName: row.admin_name,
        createdAt: row.created_at,
    }));
}

/**
 * Blocks or unblocks a teacher's account. Blocking signs them out everywhere
 * at once and stops them signing in; their data is kept as it is.
 * Returns false when there is no such teacher.
 */
export function setBlocked(db: DB, userId: number, adminId: number, blocked: boolean, reason: string) {
    return db.transaction(() => {
        const row = db.prepare("SELECT blocked_at FROM users WHERE id = ?").get(userId) as
            | { blocked_at: string | null }
            | undefined;
        if (!row) return false;

        // Already as asked: nothing to change or record
        if ((row.blocked_at !== null) === blocked) return true;

        if (blocked) {
            db.prepare("UPDATE users SET blocked_at = ?, blocked_reason = ? WHERE id = ?").run(
                new Date().toISOString(),
                reason,
                userId
            );
            db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
        } else {
            db.prepare("UPDATE users SET blocked_at = NULL, blocked_reason = '' WHERE id = ?").run(userId);
        }
        db.prepare("INSERT INTO account_blocks (user_id, admin_id, action, reason) VALUES (?, ?, ?, ?)").run(
            userId,
            adminId,
            blocked ? "block" : "unblock",
            reason
        );
        return true;
    })();
}

/** Every time an admin reset the teacher's password, newest first. */
export function listPasswordResets(db: DB, userId: number) {
    return (
        db
            .prepare(
                `SELECT r.id, r.created_at, a.name AS admin_name
                 FROM password_resets r LEFT JOIN users a ON a.id = r.admin_id
                 WHERE r.user_id = ? ORDER BY r.id DESC LIMIT 50`
            )
            .all(userId) as { id: number; created_at: string; admin_name: string | null }[]
    ).map((row) => ({ id: row.id, adminName: row.admin_name, createdAt: row.created_at }));
}

/**
 * Gives a teacher a temporary password (already hashed): they are signed out
 * everywhere and must choose a new password the next time they sign in.
 * Returns false when there is no such teacher.
 */
export function resetPassword(db: DB, userId: number, adminId: number, passwordHash: string) {
    return db.transaction(() => {
        const result = db
            .prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?")
            .run(passwordHash, userId);
        if (result.changes === 0) return false;

        db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
        db.prepare("INSERT INTO password_resets (user_id, admin_id) VALUES (?, ?)").run(userId, adminId);
        return true;
    })();
}
