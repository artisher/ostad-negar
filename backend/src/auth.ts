import crypto from "node:crypto";
import { promisify } from "node:util";
import type { NextFunction, Request, Response } from "express";
import type { DB } from "./db.js";

const scrypt = promisify(crypto.scrypt) as (
    password: string,
    salt: Buffer,
    keylen: number
) => Promise<Buffer>;

export const SESSION_COOKIE = "ostadyar_session";
const SESSION_DAYS = 30;

// ---------- Passwords ----------

/** Stored as "scrypt$salt$hash" (both base64). */
export async function hashPassword(password: string) {
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt, 64);
    return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
    const [scheme, saltText, hashText] = stored.split("$");
    if (scheme !== "scrypt" || !saltText || !hashText) return false;

    const expected = Buffer.from(hashText, "base64");
    const actual = await scrypt(password, Buffer.from(saltText, "base64"), expected.length);
    return crypto.timingSafeEqual(actual, expected);
}

// No 0/o or 1/l/i, so it can be read out over the phone without mistakes
const TEMPORARY_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** A random one-time password an admin gives to a teacher who forgot theirs. */
export function generateTemporaryPassword(length = 10) {
    let password = "";
    for (let i = 0; i < length; i++) password += TEMPORARY_ALPHABET[crypto.randomInt(TEMPORARY_ALPHABET.length)];
    return password;
}

// Used when the phone number is unknown, so a failed login takes as long
// either way and does not reveal which numbers have accounts.
let dummyHash: Promise<string> | null = null;
export function getDummyHash() {
    dummyHash ??= hashPassword("not-a-real-password");
    return dummyHash;
}

// ---------- Sessions ----------

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

/** Creates a session and returns the token for the cookie (only its hash is stored). */
export function createSession(db: DB, userId: number) {
    const token = crypto.randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
        hashToken(token),
        userId,
        expires.toISOString()
    );

    // Old sessions are cleaned up now and then
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date().toISOString());

    return { token, expires };
}

export function deleteSession(db: DB, token: string) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export function deleteOtherSessions(db: DB, userId: number, keepToken: string) {
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(userId, hashToken(keepToken));
}

function findSessionUser(db: DB, token: string) {
    return db
        .prepare(
            `SELECT users.id, users.phone, users.name
             FROM sessions JOIN users ON users.id = sessions.user_id
             WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.blocked_at IS NULL`
        )
        .get(hashToken(token), new Date().toISOString()) as
        | { id: number; phone: string; name: string }
        | undefined;
}

export function setSessionCookie(res: Response, token: string, expires: Date) {
    res.cookie(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires,
    });
}

export function clearSessionCookie(res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export type AuthedRequest = Request & {
    user: { id: number; phone: string; name: string };
    sessionToken: string;
};

/** Lets the request through only with a valid session; sets req.user. */
export function requireAuth(db: DB) {
    return (req: Request, res: Response, next: NextFunction) => {
        const token = req.cookies?.[SESSION_COOKIE];
        const user = typeof token === "string" ? findSessionUser(db, token) : undefined;

        if (!user) {
            res.status(401).json({ error: "unauthorized" });
            return;
        }

        (req as AuthedRequest).user = user;
        (req as AuthedRequest).sessionToken = token;
        next();
    };
}

// ---------- Login attempt limit ----------

/**
 * Allows `limit` attempts per key in a time window, kept in memory.
 * Enough for a single server; a shared store would be needed for several.
 */
export function createRateLimiter(limit: number, windowMs: number) {
    const attempts = new Map<string, { count: number; resetAt: number }>();

    return {
        /** Returns false once the key is over the limit. */
        hit(key: string) {
            const now = Date.now();
            const entry = attempts.get(key);

            if (!entry || entry.resetAt <= now) {
                attempts.set(key, { count: 1, resetAt: now + windowMs });
                if (attempts.size > 10_000) {
                    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
                }
                return true;
            }

            entry.count += 1;
            return entry.count <= limit;
        },
        reset(key: string) {
            attempts.delete(key);
        },
    };
}
