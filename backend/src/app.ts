import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import { z } from "zod";
import type { DB } from "./db.js";
import {
    SESSION_COOKIE,
    isLoggedIn,
    clearSessionCookie,
    createRateLimiter,
    createSession,
    deleteOtherSessions,
    deleteSession,
    generateTemporaryPassword,
    getDummyHash,
    hashPassword,
    requireAuth,
    setSessionCookie,
    verifyPassword,
    type AuthedRequest,
} from "./auth.js";
import * as data from "./data.js";
import * as billing from "./billing.js";
import * as admin from "./admin.js";
import * as photos from "./photo.js";
import * as sms from "./sms.js";
import {
    backupSchema,
    blockSchema,
    changePasswordSchema,
    checkoutSchema,
    grantSchema,
    classSchema,
    classUpdateSchema,
    dateSchema,
    homeworkSchema,
    lessonSchema,
    loginSchema,
    newPasswordSchema,
    notePatchSchema,
    noteSchema,
    photoSchema,
    profileSchema,
    registerSchema,
    resetPasswordSchema,
    sendCodeSchema,
    studentSchema,
    studentStatusSchema,
    timeSchema,
} from "./validation.js";

class HttpError extends Error {
    constructor(
        public status: number,
        public code: string,
        public details?: unknown
    ) {
        super(code);
    }
}

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
    const result = schema.safeParse(value);
    if (!result.success) {
        throw new HttpError(
            400,
            "invalid",
            result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
        );
    }
    return result.data;
}

function parseId(value: unknown) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "notFound");
    return id;
}


type AppOptions = {
    /** New accounts allowed per address per hour (tests raise it). */
    registerLimit?: number;
    /** Free days a new account gets before it needs a subscription. */
    trialDays?: number;
    /** Zarinpal, or null when payments are not set up. */
    gateway?: billing.PaymentGateway | null;
    /** Address of the website, where Zarinpal sends the payer back to. */
    appUrl?: string;
    /** Mobile numbers (09xxxxxxxxx) of the people who may open the admin panel. */
    adminPhones?: string[];
    /**
     * Sends SMS codes. When set, new Iranian numbers must be confirmed with a
     * code and teachers can reset a forgotten password themselves; when null
     * neither is offered.
     */
    sms?: sms.SmsSender | null;
    /** Numbers outside Iran may sign up too (they can't get a code, so nothing proves the number is theirs). */
    foreignSignup?: boolean;
    /** Codes sent to all numbers together in a day, to protect the SMS balance. */
    smsDailyLimit?: number;
    /** Codes one address can ask for per hour (tests raise it). */
    codesPerIpLimit?: number;
};

export function createApp(
    db: DB,
    {
        registerLimit = 10,
        trialDays = 7,
        gateway = null,
        appUrl = "http://localhost:3000",
        adminPhones = [],
        sms: smsSender = null,
        foreignSignup = false,
        smsDailyLimit = 300,
        codesPerIpLimit = 10,
    }: AppOptions = {}
) {
    const isAdmin = (phone: string) => adminPhones.includes(phone);
    const app = express();
    const auth = requireAuth(db);
    // 10 tries per phone number (and 50 per address) every 15 minutes
    const loginByPhone = createRateLimiter(10, 15 * 60 * 1000);
    const loginByIp = createRateLimiter(50, 15 * 60 * 1000);
    const registerByIp = createRateLimiter(registerLimit, 60 * 60 * 1000);
    const codesByIp = createRateLimiter(codesPerIpLimit, 60 * 60 * 1000);
    // Wrong codes: the per-code limit stops guessing one code; this stops
    // asking for many codes and guessing each a few times.
    const codeChecksByPhone = createRateLimiter(15, 60 * 60 * 1000);
    const passwordChecksByUser = createRateLimiter(10, 15 * 60 * 1000);
    const photosByUser = createRateLimiter(20, 60 * 60 * 1000);
    // Page crashes reported by browsers: enough to notice a bug, not to fill the log
    const errorReportsByIp = createRateLimiter(20, 60 * 60 * 1000);

    app.disable("x-powered-by");
    app.set("trust proxy", "loopback");
    // Photos are small; a big one is refused before it is read in full
    app.use("/api/me/photo", express.json({ limit: "450kb" }));
    app.use(express.json({ limit: "10mb" }));
    app.use(cookieParser());

    // Changes must be sent as JSON. A web page can't send JSON (or DELETE) to
    // another site without asking first, so together with SameSite cookies
    // this stops other websites from acting on a teacher's behalf.
    app.use((req, _res, next) => {
        if (["POST", "PUT", "PATCH"].includes(req.method) && !req.is("application/json")) {
            next(new HttpError(415, "jsonRequired"));
            return;
        }
        next();
    });

    const router = express.Router();

    const languagesOf = (userId: number): string[] => {
        const row = db.prepare("SELECT teaching_languages FROM users WHERE id = ?").get(userId) as
            | { teaching_languages: string }
            | undefined;
        try {
            const list = JSON.parse(row?.teaching_languages ?? "[]");
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    };

    const publicUser = (user: { id: number; phone: string; name: string }) => ({
        id: user.id,
        phone: user.phone,
        name: user.name,
        isAdmin: isAdmin(user.phone),
        languages: languagesOf(user.id),
        photo: photos.photoVersion(db, user.id),
    });

    // ---------- Auth ----------

    /** The account for this phone and password; throws when they don't match or it is blocked. */
    async function checkPassword(phone: string, password: string) {
        const user = db
            .prepare("SELECT id, phone, name, password_hash, blocked_at, must_change_password FROM users WHERE phone = ?")
            .get(phone) as
            | {
                  id: number;
                  phone: string;
                  name: string;
                  password_hash: string;
                  blocked_at: string | null;
                  must_change_password: number;
              }
            | undefined;

        const ok = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
        if (!user || !ok) throw new HttpError(401, "wrongCredentials");
        // Said only after the right password, so it doesn't reveal anything to others
        if (user.blocked_at !== null) throw new HttpError(403, "accountBlocked");
        return user;
    }

    /** Which sign-in features this server offers, for the sign-up and sign-in pages. */
    router.get("/auth/options", (_req, res) => {
        res.json({ smsVerification: smsSender !== null });
    });

    // Lets the public pages offer "open the app" instead of "log in"
    router.get("/auth/status", (req, res) => {
        res.set("Cache-Control", "no-store");
        res.json({ loggedIn: isLoggedIn(db, req.cookies?.[SESSION_COOKIE]) });
    });

    const phoneTaken = (phone: string) => Boolean(db.prepare("SELECT 1 FROM users WHERE phone = ?").get(phone));

    /** Checks an SMS code, counting wrong ones; throws when it is wrong. */
    function checkCode(phone: string, purpose: sms.CodePurpose, code: string | undefined) {
        if (!code) throw new HttpError(400, "codeRequired");
        if (!codeChecksByPhone.hit(phone)) throw new HttpError(429, "tooManyAttempts");
        if (!sms.useCode(db, phone, purpose, code)) throw new HttpError(400, "wrongCode");
        codeChecksByPhone.reset(phone);
    }

    /**
     * Texts a 6-digit code. For "register" the number must be free; for
     * "reset" the answer is the same whether or not the number has an
     * account, but only real (and not blocked) accounts get an SMS.
     */
    router.post("/auth/send-code", async (req, res) => {
        if (!smsSender) throw new HttpError(503, "smsUnavailable");
        const input = parse(sendCodeSchema, req.body);

        if (!sms.canReceiveCode(input.phone)) {
            // Numbers outside Iran can't get an SMS
            if (input.purpose === "register") {
                if (!foreignSignup) throw new HttpError(400, "iranOnly");
                res.json({ sent: false });
                return;
            }
            throw new HttpError(400, "smsIranOnly");
        }

        if (input.purpose === "register" && phoneTaken(input.phone)) throw new HttpError(409, "phoneTaken");

        const limit = sms.codeLimit(db, input.phone, input.purpose, smsDailyLimit);
        if (limit?.reason === "codeTooSoon") {
            throw new HttpError(429, "codeTooSoon", { retryAfter: limit.retryAfter });
        }
        if (limit) throw new HttpError(429, limit.reason);
        if (!codesByIp.hit(req.ip ?? "")) throw new HttpError(429, "tooManyCodes");

        const account =
            input.purpose === "reset"
                ? (db.prepare("SELECT blocked_at FROM users WHERE phone = ?").get(input.phone) as
                      | { blocked_at: string | null }
                      | undefined)
                : undefined;
        const { id, code } = sms.createCode(db, input.phone, input.purpose, req.ip ?? "");

        if (input.purpose === "register" || (account && account.blocked_at === null)) {
            try {
                await smsSender.sendCode(input.phone, code);
            } catch (error) {
                sms.deleteCode(db, id);
                console.error(error);
                throw new HttpError(502, "smsFailed");
            }
        }
        res.json({ sent: true, resendAfter: sms.RESEND_SECONDS });
    });

    router.post("/auth/register", async (req, res) => {
        if (!registerByIp.hit(req.ip ?? "")) throw new HttpError(429, "tooManyAttempts");
        const input = parse(registerSchema, req.body);

        // Without a code anyone could make up foreign numbers for more free days
        if (!foreignSignup && !sms.canReceiveCode(input.phone)) throw new HttpError(400, "iranOnly");
        if (phoneTaken(input.phone)) throw new HttpError(409, "phoneTaken");
        // With SMS on, Iranian numbers must prove they belong to this person
        const verified = smsSender !== null && sms.canReceiveCode(input.phone);
        if (verified) checkCode(input.phone, "register", input.code);

        const passwordHash = await hashPassword(input.password);
        // A double tap sends this twice: the first one may have finished meanwhile
        if (phoneTaken(input.phone)) throw new HttpError(409, "phoneTaken");

        const result = db
            .prepare(
                "INSERT INTO users (phone, name, password_hash, subscription_until, phone_verified_at, teaching_languages) VALUES (?, ?, ?, ?, ?, ?)"
            )
            .run(
                input.phone,
                input.name,
                passwordHash,
                billing.trialEnd(trialDays),
                verified ? new Date().toISOString() : null,
                JSON.stringify(input.languages ?? [])
            );
        const userId = Number(result.lastInsertRowid);

        const session = createSession(db, userId);
        setSessionCookie(res, session.token, session.expires);
        res.status(201).json({
            user: publicUser({ id: userId, phone: input.phone, name: input.name }),
            subscription: billing.getSubscription(db, userId),
        });
    });

    router.post("/auth/login", async (req, res) => {
        const input = parse(loginSchema, req.body);

        if (!loginByIp.hit(req.ip ?? "") || !loginByPhone.hit(input.phone)) {
            throw new HttpError(429, "tooManyAttempts");
        }

        const user = await checkPassword(input.phone, input.password);
        // A temporary password from an admin only lets them choose a new one
        // (POST /auth/new-password); it never opens the account itself.
        if (user.must_change_password === 1) throw new HttpError(403, "passwordChangeRequired");

        loginByPhone.reset(input.phone);
        const session = createSession(db, user.id);
        setSessionCookie(res, session.token, session.expires);
        res.json({ user: publicUser(user), subscription: billing.getSubscription(db, user.id) });
    });

    router.post("/auth/new-password", async (req, res) => {
        const input = parse(newPasswordSchema, req.body);

        if (!loginByIp.hit(req.ip ?? "") || !loginByPhone.hit(input.phone)) {
            throw new HttpError(429, "tooManyAttempts");
        }

        const user = await checkPassword(input.phone, input.password);
        if (user.must_change_password !== 1) throw new HttpError(400, "invalid");
        if (input.newPassword === input.password) throw new HttpError(400, "samePassword");

        db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(
            await hashPassword(input.newPassword),
            user.id
        );
        loginByPhone.reset(input.phone);
        const session = createSession(db, user.id);
        setSessionCookie(res, session.token, session.expires);
        res.json({ user: publicUser(user), subscription: billing.getSubscription(db, user.id) });
    });

    /** Forgot password: a code sent by SMS lets the teacher choose a new one. */
    router.post("/auth/reset-password", async (req, res) => {
        if (!smsSender) throw new HttpError(503, "smsUnavailable");
        const input = parse(resetPasswordSchema, req.body);
        checkCode(input.phone, "reset", input.code);

        const user = db.prepare("SELECT id, phone, name, blocked_at FROM users WHERE phone = ?").get(input.phone) as
            | { id: number; phone: string; name: string; blocked_at: string | null }
            | undefined;
        // Codes are only sent to real accounts, so this is rare (deleted meanwhile)
        if (!user) throw new HttpError(400, "wrongCode");
        if (user.blocked_at !== null) throw new HttpError(403, "accountBlocked");

        const passwordHash = await hashPassword(input.newPassword);
        db.transaction(() => {
            db.prepare(
                "UPDATE users SET password_hash = ?, must_change_password = 0, phone_verified_at = COALESCE(phone_verified_at, ?) WHERE id = ?"
            ).run(passwordHash, new Date().toISOString(), user.id);
            // Whoever knew the old password is signed out everywhere
            db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
        })();
        loginByPhone.reset(input.phone);

        const session = createSession(db, user.id);
        setSessionCookie(res, session.token, session.expires);
        res.json({ user: publicUser(user), subscription: billing.getSubscription(db, user.id) });
    });

    router.post("/auth/logout", (req, res) => {
        const token = req.cookies?.[SESSION_COOKIE];
        if (typeof token === "string") deleteSession(db, token);
        clearSessionCookie(res);
        res.json({ ok: true });
    });

    router.get("/auth/me", auth, (req, res) => {
        const { user } = req as AuthedRequest;
        res.json({ user: publicUser(user), subscription: billing.getSubscription(db, user.id) });
    });

    router.patch("/me", auth, (req, res) => {
        const { user } = req as AuthedRequest;
        const input = parse(profileSchema, req.body);
        const name = input.name ?? user.name;
        if (input.name !== undefined) db.prepare("UPDATE users SET name = ? WHERE id = ?").run(input.name, user.id);
        if (input.languages !== undefined) {
            db.prepare("UPDATE users SET teaching_languages = ? WHERE id = ?").run(JSON.stringify(input.languages), user.id);
        }
        res.json({ user: { ...publicUser(user), name } });
    });

    router.get("/me/photo", auth, (req, res) => {
        const photo = photos.getPhoto(db, (req as AuthedRequest).user.id);
        if (!photo) throw new HttpError(404, "notFound");
        // The address has the photo's version in it, so it can be kept
        res.set("Cache-Control", "private, max-age=31536000, immutable");
        res.set("X-Content-Type-Options", "nosniff");
        res.type(photo.type).send(photo.data);
    });
    router.put("/me/photo", auth, (req, res) => {
        const { user } = req as AuthedRequest;
        const { image } = parse(photoSchema, req.body);
        if (!photosByUser.hit(String(user.id))) throw new HttpError(429, "tooManyPhotos");
        const problem = photos.savePhoto(db, user.id, image);
        if (problem) throw new HttpError(problem === "photoTooLarge" ? 413 : 400, problem);
        res.json({ user: publicUser(user) });
    });
    router.delete("/me/photo", auth, (req, res) => {
        const { user } = req as AuthedRequest;
        photos.deletePhoto(db, user.id);
        res.json({ user: publicUser(user) });
    });

    router.post("/me/password", auth, async (req, res) => {
        const { user, sessionToken } = req as AuthedRequest;
        const input = parse(changePasswordSchema, req.body);
        if (!passwordChecksByUser.hit(String(user.id))) throw new HttpError(429, "tooManyAttempts");

        const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
        if (!(await verifyPassword(input.currentPassword, row.password_hash))) {
            throw new HttpError(400, "wrongPassword");
        }

        db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(
            await hashPassword(input.newPassword),
            user.id
        );
        passwordChecksByUser.reset(String(user.id));
        // Sign out every other device
        deleteOtherSessions(db, user.id, sessionToken);
        res.json({ ok: true });
    });

    // ---------- Teaching data ----------
    // Every change answers with all of the teacher's data, so the app can
    // show the new state without another request.

    const userId = (req: Request) => (req as AuthedRequest).user.id;

    // Without a subscription (or the free first days) teachers can't see or
    // change their data. It stays saved: they can download a backup
    // (/export), delete it, or renew to get everything back.
    const paid = (req: Request, _res: Response, next: NextFunction) => {
        if (!billing.getSubscription(db, userId(req)).active) {
            next(new HttpError(402, "subscriptionRequired"));
            return;
        }
        next();
    };
    const member = [auth, paid];
    const sendData = (req: Request, res: Response, status = 200, extra: object = {}) =>
        res.status(status).json({ ...extra, data: data.getAllData(db, userId(req)) });

    router.get("/data", ...member, (req, res) => sendData(req, res));

    router.post("/students", ...member, (req, res) => {
        const id = data.createStudent(db, userId(req), parse(studentSchema, req.body));
        sendData(req, res, 201, { id });
    });
    router.put("/students/:id", ...member, (req, res) => {
        data.updateStudent(db, userId(req), parseId(req.params.id), parse(studentSchema, req.body));
        sendData(req, res);
    });
    router.patch("/students/:id/status", ...member, (req, res) => {
        const { status } = parse(studentStatusSchema, req.body);
        data.setStudentStatus(db, userId(req), parseId(req.params.id), status);
        sendData(req, res);
    });
    router.delete("/students/:id", ...member, (req, res) => {
        data.deleteStudent(db, userId(req), parseId(req.params.id));
        sendData(req, res);
    });

    router.post("/classes", ...member, (req, res) => {
        const id = data.createClass(db, userId(req), parse(classSchema, req.body));
        sendData(req, res, 201, { id });
    });
    router.put("/classes/:id", ...member, (req, res) => {
        data.updateClass(db, userId(req), parseId(req.params.id), parse(classSchema, req.body));
        sendData(req, res);
    });
    router.patch("/classes/:id/status", ...member, (req, res) => {
        const { status } = parse(classUpdateSchema, req.body);
        data.setClassStatus(db, userId(req), parseId(req.params.id), status);
        sendData(req, res);
    });
    router.delete("/classes/:id", ...member, (req, res) => {
        data.deleteClass(db, userId(req), parseId(req.params.id));
        sendData(req, res);
    });

    router.put("/classes/:id/lessons/:date", ...member, (req, res) => {
        const date = parse(dateSchema, req.params.date);
        data.saveLesson(db, userId(req), parseId(req.params.id), date, parse(lessonSchema, req.body));
        sendData(req, res);
    });
    // Cancel one session (or bring it back)
    const sessionOf = (req: Request) => ({
        classId: parseId(req.params.id),
        date: parse(dateSchema, req.params.date),
        start: parse(timeSchema, req.params.start),
    });
    router.put("/classes/:id/cancellations/:date/:start", ...member, (req, res) => {
        data.setCancelled(db, userId(req), sessionOf(req), true);
        sendData(req, res);
    });
    router.delete("/classes/:id/cancellations/:date/:start", ...member, (req, res) => {
        data.setCancelled(db, userId(req), sessionOf(req), false);
        sendData(req, res);
    });

    router.patch("/lessons/:id/homework", ...member, (req, res) => {
        const { homeworkStatus } = parse(homeworkSchema, req.body);
        data.setHomeworkStatus(db, userId(req), parseId(req.params.id), homeworkStatus);
        sendData(req, res);
    });

    router.post("/notes", ...member, (req, res) => {
        const id = data.createNote(db, userId(req), parse(noteSchema, req.body));
        sendData(req, res, 201, { id });
    });
    router.patch("/notes/:id", ...member, (req, res) => {
        data.updateNote(db, userId(req), parseId(req.params.id), parse(notePatchSchema, req.body));
        sendData(req, res);
    });
    router.delete("/notes/:id", ...member, (req, res) => {
        data.deleteNote(db, userId(req), parseId(req.params.id));
        sendData(req, res);
    });

    router.get("/export", auth, (req, res) => {
        res.json({ app: "ostadyar", version: 2, ...data.getAllData(db, userId(req)) });
    });
    router.post("/import", ...member, (req, res) => {
        data.importBackup(db, userId(req), parse(backupSchema, req.body));
        sendData(req, res);
    });
    router.delete("/data", auth, (req, res) => {
        data.deleteAllData(db, userId(req));
        sendData(req, res);
    });

    // ---------- Subscription (Zarinpal) ----------

    // Public: the prices on the home page
    router.get("/plans", (_req, res) => {
        res.json({ plans: billing.PLANS, trialDays });
    });

    router.get("/billing", auth, (req, res) => {
        res.json({
            plans: billing.PLANS,
            subscription: billing.getSubscription(db, userId(req)),
            payments: billing.listPayments(db, userId(req)),
            available: gateway !== null,
        });
    });

    router.post("/billing/checkout", auth, async (req, res) => {
        const { user } = req as AuthedRequest;
        const input = parse(checkoutSchema, req.body);
        if (!gateway) throw new HttpError(503, "paymentUnavailable");

        const payment = billing.createPayment(db, user.id, input.plan, input.locale);
        try {
            const { authority, payUrl } = await gateway.request({
                amountRial: payment.amountRial,
                description: `اشتراک ${payment.plan.months} ماهه استادنگار`,
                callbackUrl: `${appUrl}/api/billing/callback`,
                mobile: /^09\d{9}$/.test(user.phone) ? user.phone : undefined,
            });
            billing.setPaymentAuthority(db, payment.id, authority);
            res.json({ url: payUrl });
        } catch (error) {
            billing.failPayment(db, payment.id);
            console.error("Zarinpal request failed:", error);
            throw new HttpError(502, "paymentFailed");
        }
    });

    // Zarinpal sends the payer's browser here after paying (or cancelling).
    router.get("/billing/callback", async (req, res) => {
        const authority = typeof req.query.Authority === "string" ? req.query.Authority : "";
        const payment = authority ? billing.findPayment(db, authority) : undefined;
        const back = (result: "paid" | "failed" | "cancelled" | "checking", locale = "fa") =>
            res.redirect(303, `${appUrl}/${locale}/subscription?payment=${result}`);

        if (!payment || !gateway) return back("failed");
        if (payment.status === "paid") return back("paid", payment.locale);
        if (req.query.Status !== "OK") {
            billing.failPayment(db, payment.id);
            return back("cancelled", payment.locale);
        }

        try {
            const result = await gateway.verify({ amountRial: payment.amount, authority });
            if (!result.ok) {
                billing.failPayment(db, payment.id);
                return back("failed", payment.locale);
            }
            billing.completePayment(db, payment.id, { refId: result.refId, cardPan: result.cardPan });
            return back("paid", payment.locale);
        } catch (error) {
            // Left pending: recheckPayments asks again until there is an answer.
            console.error("Zarinpal verify failed:", error);
            return back("checking", payment.locale);
        }
    });

    // ---------- Admin panel ----------

    const adminOnly = (req: Request, _res: Response, next: NextFunction) => {
        // 404 rather than 403, so the panel's existence isn't advertised
        if (!isAdmin((req as AuthedRequest).user.phone)) {
            next(new HttpError(404, "notFound"));
            return;
        }
        next();
    };

    router.get("/admin/overview", auth, adminOnly, (_req, res) => {
        res.json(admin.getOverview(db));
    });

    router.get("/admin/teachers/:id", auth, adminOnly, (req, res) => {
        const detail = admin.getTeacherDetail(db, parseId(req.params.id), userId(req));
        if (!detail) throw new HttpError(404, "notFound");
        res.json(detail);
    });

    router.get("/admin/teachers/:id/export", auth, adminOnly, (req, res) => {
        const backup = admin.exportTeacher(db, parseId(req.params.id), userId(req));
        if (!backup) throw new HttpError(404, "notFound");
        res.json(backup);
    });

    router.post("/admin/teachers/:id/grant", auth, adminOnly, (req, res) => {
        const input = parse(grantSchema, req.body);
        if (!admin.grantDays(db, parseId(req.params.id), userId(req), input.days, input.note)) {
            throw new HttpError(404, "notFound");
        }
        res.json(admin.getOverview(db));
    });

    // Block or unblock a teacher. Admins can't be blocked (not even by mistake, themselves).
    router.post("/admin/teachers/:id/block", auth, adminOnly, (req, res) => {
        const id = parseId(req.params.id);
        const input = parse(blockSchema, req.body);
        const target = db.prepare("SELECT phone FROM users WHERE id = ?").get(id) as { phone: string } | undefined;
        if (!target) throw new HttpError(404, "notFound");
        if (isAdmin(target.phone)) throw new HttpError(400, "cannotBlockAdmin");

        admin.setBlocked(db, id, userId(req), input.blocked, input.reason);
        res.json({ teacher: admin.getTeacher(db, id), blocks: admin.listBlocks(db, id) });
    });

    // A teacher who forgot their password: makes a temporary one, shown to
    // the admin only once, to give to the teacher. Admins change their own
    // password in their settings instead.
    router.post("/admin/teachers/:id/reset-password", auth, adminOnly, async (req, res) => {
        const id = parseId(req.params.id);
        const target = db.prepare("SELECT phone FROM users WHERE id = ?").get(id) as { phone: string } | undefined;
        if (!target) throw new HttpError(404, "notFound");
        if (isAdmin(target.phone)) throw new HttpError(400, "cannotResetAdmin");

        const password = generateTemporaryPassword();
        admin.resetPassword(db, id, userId(req), await hashPassword(password));
        res.set("Cache-Control", "no-store");
        res.json({ password, teacher: admin.getTeacher(db, id), passwordResets: admin.listPasswordResets(db, id) });
    });

    /** A page broke in someone's browser: write it to the log so it can be fixed. */
    router.post("/client-errors", (req, res) => {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const text = (value: unknown, max: number) =>
            typeof value === "string" ? value.replace(/[\r\n\t]+/g, " ").slice(0, max) : "";
        if (errorReportsByIp.hit(req.ip ?? "")) {
            console.error(
                `Client error on ${text(body.path, 200) || "?"}: ${text(body.message, 500) || "?"}` +
                    (body.digest ? ` (digest ${text(body.digest, 100)})` : "")
            );
        }
        res.status(204).end();
    });

    router.get("/health", (_req, res) => {
        res.json({ ok: true });
    });

    app.use("/api", router);

    app.use((_req, res) => {
        res.status(404).json({ error: "notFound" });
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
        if (error instanceof HttpError) {
            res.status(error.status).json({ error: error.code, details: error.details });
        } else if (error instanceof data.NotFoundError) {
            res.status(404).json({ error: "notFound" });
        } else if (error instanceof data.InvalidError) {
            res.status(400).json({ error: error.message });
        } else if (error instanceof SyntaxError && "body" in error) {
            res.status(400).json({ error: "invalidJson" });
        } else if ((error as { type?: string })?.type === "entity.too.large") {
            res.status(413).json({ error: "tooLarge" });
        } else {
            console.error(error);
            res.status(500).json({ error: "serverError" });
        }
    });

    return app;
}
