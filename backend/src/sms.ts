import crypto from "node:crypto";
import type { DB } from "./db.js";

/** Sends a one-time code to a mobile number. */
export type SmsSender = {
    sendCode(phone: string, code: string): Promise<void>;
};

export class SmsError extends Error {}

/**
 * Faraz SMS (api.iranpayamak.com): sends the code with an approved pattern,
 * which is delivered in seconds and without a manual review of each text.
 */
export function createFarazSms({
    apiKey,
    patternCode,
    line,
    fetchImpl = fetch,
}: {
    apiKey: string;
    patternCode: string;
    line: string;
    fetchImpl?: typeof fetch;
}): SmsSender {
    return {
        async sendCode(phone, code) {
            type Answer = { status?: string; message?: string } | null;
            let body = null as Answer;
            try {
                const response = await fetchImpl("https://api.iranpayamak.com/ws/v1/sms/pattern", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Api-Key": apiKey },
                    body: JSON.stringify({
                        code: patternCode,
                        recipient: phone,
                        attributes: { code },
                        line_number: line,
                        number_format: "english",
                    }),
                    signal: AbortSignal.timeout(15_000),
                });
                body = (await response.json().catch(() => null)) as Answer;
                if (response.ok && body?.status === "success") return;
            } catch (error) {
                throw new SmsError(`Faraz SMS unreachable: ${(error as Error).message}`);
            }
            throw new SmsError(`Faraz SMS refused: ${body?.message ?? "no answer"}`);
        },
    };
}

/** For development without an SMS account: prints the code in the server log. */
export function createConsoleSms(): SmsSender {
    return {
        async sendCode(phone, code) {
            console.log(`[sms] code for ${phone}: ${code}`);
        },
    };
}

// ---------- One-time codes ----------

export type CodePurpose = "register" | "reset";

const CODE_MINUTES = 5;
/** Wrong guesses allowed for one code before it stops working. */
const MAX_ATTEMPTS = 5;
/** Time a phone number has to wait before it can ask for another code. */
export const RESEND_SECONDS = 120;
/** Codes one phone number can get in a day. */
const PHONE_DAILY_LIMIT = 5;

const hashCode = (phone: string, purpose: CodePurpose, code: string) =>
    crypto.createHash("sha256").update(`${purpose}:${phone}:${code}`).digest("hex");

const isoAgo = (ms: number) => new Date(Date.now() - ms).toISOString();

/**
 * Why a new code can't be sent now, or null if it can. Checked against the
 * database, so the limits hold across restarts.
 */
export function codeLimit(db: DB, phone: string, purpose: CodePurpose, dailyLimit: number) {
    // The wait is per purpose: a sign-up code doesn't hold up a reset code
    const last = db
        .prepare("SELECT created_at FROM verification_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1")
        .get(phone, purpose) as { created_at: string } | undefined;
    if (last) {
        const wait = Math.ceil((Date.parse(last.created_at) + RESEND_SECONDS * 1000 - Date.now()) / 1000);
        if (wait > 0) return { reason: "codeTooSoon" as const, retryAfter: wait };
    }

    const day = isoAgo(24 * 60 * 60 * 1000);
    const forPhone = db
        .prepare("SELECT COUNT(*) AS count FROM verification_codes WHERE phone = ? AND created_at > ?")
        .get(phone, day) as { count: number };
    if (forPhone.count >= PHONE_DAILY_LIMIT) return { reason: "tooManyCodes" as const };

    // All phones together, so nobody can empty the SMS balance
    const total = db.prepare("SELECT COUNT(*) AS count FROM verification_codes WHERE created_at > ?").get(day) as {
        count: number;
    };
    if (total.count >= dailyLimit) return { reason: "smsUnavailable" as const };

    return null;
}

/** Makes a new 6-digit code (older unused ones stop working) and returns it to be sent. */
export function createCode(db: DB, phone: string, purpose: CodePurpose, ip: string) {
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    const expires = new Date(Date.now() + CODE_MINUTES * 60 * 1000).toISOString();

    const id = db.transaction(() => {
        db.prepare(
            "UPDATE verification_codes SET used_at = ? WHERE phone = ? AND purpose = ? AND used_at IS NULL"
        ).run(new Date().toISOString(), phone, purpose);
        return Number(
            db
                .prepare(
                    "INSERT INTO verification_codes (phone, purpose, code_hash, ip, expires_at) VALUES (?, ?, ?, ?, ?)"
                )
                .run(phone, purpose, hashCode(phone, purpose, code), ip, expires).lastInsertRowid
        );
    })();

    return { id, code };
}

/** Forgets a code that could not be sent, so it doesn't count against the limits. */
export function deleteCode(db: DB, id: number) {
    db.prepare("DELETE FROM verification_codes WHERE id = ?").run(id);
}

/**
 * Checks a code the person typed. A right code is used up; a wrong one
 * counts as an attempt. Returns false when it doesn't match (or is too old).
 */
export function useCode(db: DB, phone: string, purpose: CodePurpose, code: string) {
    const row = db
        .prepare(
            `SELECT id, code_hash, attempts FROM verification_codes
             WHERE phone = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
             ORDER BY id DESC LIMIT 1`
        )
        .get(phone, purpose, new Date().toISOString()) as
        | { id: number; code_hash: string; attempts: number }
        | undefined;
    if (!row || row.attempts >= MAX_ATTEMPTS) return false;

    const expected = Buffer.from(row.code_hash, "hex");
    const actual = Buffer.from(hashCode(phone, purpose, code), "hex");
    if (!crypto.timingSafeEqual(expected, actual)) {
        db.prepare("UPDATE verification_codes SET attempts = attempts + 1 WHERE id = ?").run(row.id);
        return false;
    }

    db.prepare("UPDATE verification_codes SET used_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
    return true;
}

/** Only Iranian mobiles (09…) can get a code. */
export const canReceiveCode = (phone: string) => /^09\d{9}$/.test(phone);
