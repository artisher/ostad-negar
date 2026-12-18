import type { DB } from "./db.js";

// Profile photos. The app shrinks them to a small square before sending, so
// anything bigger than this did not come from the app.
export const MAX_PHOTO_BYTES = 200 * 1024;

/** The real type of an image from its first bytes (never from what the sender says). */
function imageType(data: Buffer) {
    if (data.length < 12) return null;
    if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
    if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
    if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
    return null;
}

/** Saves the photo; returns an error code when it can't be accepted. */
export function savePhoto(db: DB, userId: number, base64: string): "photoInvalid" | "photoTooLarge" | null {
    const data = Buffer.from(base64, "base64");
    if (data.length > MAX_PHOTO_BYTES) return "photoTooLarge";
    const type = imageType(data);
    if (!type) return "photoInvalid";

    db.prepare(
        `INSERT INTO user_photos (user_id, type, data, version) VALUES (?, ?, ?, ?)
         ON CONFLICT (user_id) DO UPDATE SET type = excluded.type, data = excluded.data, version = excluded.version`
    ).run(userId, type, data, `${userId}-${Date.now()}`);
    return null;
}

export function deletePhoto(db: DB, userId: number) {
    db.prepare("DELETE FROM user_photos WHERE user_id = ?").run(userId);
}

export function getPhoto(db: DB, userId: number) {
    return db.prepare("SELECT type, data FROM user_photos WHERE user_id = ?").get(userId) as
        | { type: string; data: Buffer }
        | undefined;
}

/** Changes with every new photo, so browsers can keep the old one until then. */
export function photoVersion(db: DB, userId: number) {
    const row = db.prepare("SELECT version FROM user_photos WHERE user_id = ?").get(userId) as
        | { version: string }
        | undefined;
    return row?.version ?? null;
}
