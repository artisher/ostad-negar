import { z } from "zod";
import { PLAN_IDS } from "./billing.js";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Turns the ways people type a phone number into one form:
 * Iranian mobiles become 09xxxxxxxxx (from +98, 0098, 98 or 9xx...),
 * other countries stay as +<digits>. Returns null if it isn't a phone number.
 */
export function normalizePhone(input: string): string | null {
    let value = input
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
        .replace(/[\s\-().]/g, "");

    if (value.startsWith("00")) value = `+${value.slice(2)}`;
    if (value.startsWith("+98")) value = `0${value.slice(3)}`;
    else if (/^98 ?9\d{9}$/.test(value)) value = `0${value.slice(2)}`;
    if (/^9\d{9}$/.test(value)) value = `0${value}`;

    if (/^09\d{9}$/.test(value)) return value;
    if (/^\+[1-9]\d{7,14}$/.test(value)) return value;
    return null;
}

const phone = z
    .string()
    .max(30)
    .transform((value, ctx) => {
        const normalized = normalizePhone(value);
        if (!normalized) {
            ctx.addIssue({ code: "custom", message: "invalidPhone" });
            return z.NEVER;
        }
        return normalized;
    });

const password = z.string().min(8, "passwordTooShort").max(200);
const name = z.string().trim().min(1, "nameRequired").max(100);
const shortText = z.string().trim().max(200);
const longText = z.string().trim().max(10_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalidTime");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalidDate");
const status = z.enum(["active", "inactive"]);
const day = z.enum(["saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"]);
const id = z.number().int().positive();

/** A 6-digit SMS code; Persian or Arabic digits are accepted too. */
const smsCode = z
    .string()
    .max(20)
    .transform((value) =>
        value
            .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
            .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
            .replace(/\s/g, "")
    )
    .pipe(z.string().regex(/^\d{6}$/, "wrongCode"));

/** Languages a teacher can say they teach (same names as on classes and students). */
export const TEACHING_LANGUAGES = [
    "English",
    "German",
    "French",
    "Spanish",
    "Italian",
    "Turkish",
    "Arabic",
    "Russian",
    "Chinese",
    "Persian",
] as const;

const languages = z
    .array(z.enum(TEACHING_LANGUAGES, { message: "languagesRequired" }))
    .min(1, "languagesRequired")
    .max(TEACHING_LANGUAGES.length)
    .transform((list) => [...new Set(list)]);

// Older pages may still send no languages; the teacher can add them in Settings
export const registerSchema = z.object({ name, phone, password, code: smsCode.optional(), languages: languages.optional() });
export const sendCodeSchema = z.object({ phone, purpose: z.enum(["register", "reset"]) });
export const resetPasswordSchema = z.object({ phone, code: smsCode, newPassword: password });
export const loginSchema = z.object({ phone, password: z.string().min(1).max(200) });
export const profileSchema = z.object({ name: name.optional(), languages: languages.optional() });
/** Signing in with a temporary password from an admin, and choosing a new one. */
export const newPasswordSchema = z.object({
    phone,
    password: z.string().min(1).max(200),
    newPassword: password,
});
export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1).max(200),
    newPassword: password,
});

/** Price of one session in Toman; optional. */
const sessionFee = z.number().int().min(0).max(1_000_000_000).nullable().default(null);

export const studentSchema = z.object({
    name,
    phone: z.string().trim().max(30).default(""),
    email: z.union([z.literal(""), z.email().max(200)]).default(""),
    language: shortText.min(1),
    level: shortText.min(1),
    sessionFee,
});
export const studentStatusSchema = z.object({ status });

const scheduleItem = z
    .object({ day, start: time, end: time })
    .refine((item) => item.end > item.start, { message: "endBeforeStart" });

export const classSchema = z
    .object({
        name,
        language: shortText.min(1),
        level: shortText.min(1),
        type: z.enum(["private", "group"]),
        location: z.enum(["online", "inPerson"]),
        meetingLink: z.string().trim().max(500).default(""),
        address: z.string().trim().max(500).default(""),
        book: shortText.default(""),
        lastPage: z.string().trim().max(20).default(""),
        studentIds: z.array(id).max(200).default([]),
        schedule: z.array(scheduleItem).max(50),
    })
    .refine((item) => item.type === "group" || item.studentIds.length <= 1, {
        message: "privateClassOneStudent",
    });
export const classUpdateSchema = z.object({ status });

export const lessonSchema = z.object({
    duration: z.number().int().min(0).max(24 * 60),
    // Older reports have a "what was taught" text; new ones only page and homework
    topic: z.string().trim().max(10_000).default(""),
    homework: longText.default(""),
    homeworkStatus: z.enum(["pending", "completed"]).optional(),
    lastPage: z.string().trim().max(20).default(""),
});
export const homeworkSchema = z.object({ homeworkStatus: z.enum(["pending", "completed"]) });

export const noteSchema = z.object({
    title: z.string().trim().max(200),
    body: longText.default(""),
    studentId: id.nullable().default(null),
    classId: id.nullable().default(null),
    pinned: z.boolean().default(false),
});
export const notePatchSchema = noteSchema.partial();

export { date as dateSchema, time as timeSchema };

/** A profile photo as base64; the app makes it small before sending it. */
export const photoSchema = z.object({ image: z.string().min(1, "photoInvalid").max(400_000, "photoTooLarge") });

/** A backup file: the same shapes the app uses, with the ids from the old data. */
export const backupSchema = z.object({
    students: z
        .array(
            z.object({
                id: z.number(),
                name,
                phone: z.string().max(30).default(""),
                email: z.string().max(200).default(""),
                language: shortText.default("English"),
                level: shortText.default("A1"),
                sessionFee,
                status: status.default("active"),
            })
        )
        .max(5_000)
        .default([]),
    classes: z
        .array(
            z.object({
                id: z.number(),
                name,
                language: shortText.default("English"),
                level: shortText.default("A1"),
                type: z.enum(["private", "group"]).default("private"),
                location: z.enum(["online", "inPerson"]).default("online"),
                meetingLink: z.string().max(500).default(""),
                address: z.string().max(500).default(""),
                book: shortText.default(""),
                lastPage: z.string().max(20).default(""),
                status: status.default("active"),
                studentIds: z.array(z.number()).max(200).default([]),
                schedule: z.array(scheduleItem).max(50).default([]),
            })
        )
        .max(2_000)
        .default([]),
    lessons: z
        .array(
            z.object({
                classId: z.number(),
                date,
                duration: z.number().int().min(0).max(24 * 60).default(60),
                topic: z.string().max(10_000),
                homework: z.string().max(10_000).default(""),
                homeworkStatus: z.enum(["pending", "completed"]).default("pending"),
                lastPage: z.string().max(20).optional().default(""),
                createdAt: z.string().max(40).optional(),
            })
        )
        .max(100_000)
        .default([]),
    notes: z
        .array(
            z.object({
                title: z.string().max(200),
                body: z.string().max(10_000).default(""),
                studentId: z.number().nullable().default(null),
                classId: z.number().nullable().default(null),
                pinned: z.boolean().default(false),
                createdAt: z.string().max(40).optional(),
                updatedAt: z.string().max(40).optional(),
            })
        )
        .max(20_000)
        .default([]),
    // Backups from before sessions could be cancelled don't have this
    cancellations: z
        .array(z.object({ classId: z.number(), date, start: time }))
        .max(100_000)
        .default([]),
});

export type Backup = z.infer<typeof backupSchema>;

export const checkoutSchema = z.object({
    plan: z.enum(PLAN_IDS),
    locale: z.enum(["fa", "en"]).default("fa"),
});

/** 100 years: no real limit, it only keeps the end date a valid one. */
const MAX_GRANT_DAYS = 36_500;

export const grantSchema = z.object({
    days: z.number().int().min(1, "daysRange").max(MAX_GRANT_DAYS, "daysRange"),
    note: z.string().trim().max(200).default(""),
});

export const blockSchema = z.object({
    blocked: z.boolean(),
    reason: z.string().trim().max(200).default(""),
});
