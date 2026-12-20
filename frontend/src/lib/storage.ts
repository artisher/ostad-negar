// Data layer. The teacher's data lives on the server (see /backend); this file
// keeps a copy in memory so pages can read it instantly, and every change is
// sent to the API, which answers with the updated data.

export type Status = "active" | "inactive";
export type ClassType = "private" | "group";
export type ClassLocation = "online" | "inPerson";

export type Student = {
    id: number;
    name: string;
    phone: string;
    email: string;
    language: string;
    level: string;
    /** Price of one session in Toman, or null when not written down */
    sessionFee: number | null;
    status: Status;
};

export type ScheduleItem = {
    day: string;
    start: string;
    end: string;
};

export type TeachingClass = {
    id: number;
    name: string;
    language: string;
    level: string;
    type: ClassType;
    location: ClassLocation;
    meetingLink: string; // online: Google Meet / Zoom / Skyroom link
    address: string; // in person: where the class is held
    book: string;
    lastPage: string; // last page taught
    status: Status;
    studentIds: number[];
    schedule: ScheduleItem[];
    /** When the class was added (ISO); sessions before it never need a report. */
    createdAt: string;
};

export type Lesson = {
    id: number;
    classId: number;
    date: string; // YYYY-MM-DD
    duration: number;
    topic: string;
    homework: string;
    homeworkStatus: "pending" | "completed";
    lastPage: string;
    createdAt: string;
};

export type Note = {
    id: number;
    title: string;
    body: string;
    studentId: number | null;
    classId: number | null;
    pinned: boolean;
    createdAt: string;
    updatedAt: string;
};

export type User = {
    id: number;
    phone: string;
    name: string;
    /** May open the admin panel */
    isAdmin?: boolean;
    /** Languages the teacher teaches (from TEACHING_LANGUAGES) */
    languages?: string[];
    /** Version of the profile photo (see Avatar), or null without one */
    photo?: string | null;
};

export type Subscription = {
    /** ISO time the account can be changed until. */
    until: string | null;
    active: boolean;
    /** True while the teacher has never paid (free trial). */
    trial: boolean;
};

export type PlanId = "1m" | "3m" | "6m";
export type Plan = { id: PlanId; months: number; days: number; price: number };
export type Payment = { id: number; plan: PlanId; price: number; refId: string | null; cardPan: string | null; paidAt: string };
export type Billing = { plans: Plan[]; subscription: Subscription; payments: Payment[]; available: boolean };

/** One session that will not be held. */
export type Cancellation = { classId: number; date: string; start: string };

/** One concrete occurrence of a class on a given date. */
export type Session = {
    key: string;
    classId: number;
    date: string;
    start: string;
    end: string;
};

/** Languages a teacher can teach; the server accepts the same list. */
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
];
export const LANGUAGES = TEACHING_LANGUAGES;
export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export const WEEK_DAYS_FROM_SATURDAY = [
    "saturday",
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
];

/** Fired whenever the in-memory data changes. */
export const DATA_CHANGED_EVENT = "ostadyar-data-changed";
/** Fired when a change fails; detail is an error code (see the "Errors" messages). */
export const ERROR_EVENT = "ostadyar-error";
/** Fired after a change worth confirming; detail is a "Toasts" message key. */
export const SUCCESS_EVENT = "ostadyar-success";
/** Fired when the login has expired; the app sends the teacher to the login page. */
export const UNAUTHORIZED_EVENT = "ostadyar-unauthorized";

// ---------- API ----------

export class ApiError extends Error {
    constructor(
        public status: number,
        public code: string,
        public details?: { path: string; message: string }[] | { retryAfter?: number }
    ) {
        super(code);
    }

    /** The first field message (e.g. "passwordTooShort"), or the general code. */
    get reason() {
        return (Array.isArray(this.details) ? this.details[0]?.message : undefined) ?? this.code;
    }
}

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`/api${path}`, {
            method,
            credentials: "same-origin",
            headers: body !== undefined ? { "content-type": "application/json" } : undefined,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new ApiError(0, "network");
    }

    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
        if (response.status === 401 && !path.startsWith("/auth/")) {
            window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        }
        throw new ApiError(response.status, json.error ?? "serverError", json.details);
    }

    return json as T;
}

// ---------- In-memory copy ----------

type AppState = {
    user: User;
    subscription: Subscription;
    students: Student[];
    classes: TeachingClass[];
    lessons: Lesson[];
    notes: Note[];
    cancellations: Cancellation[];
};

type DataResponse = { data: Omit<AppState, "user" | "subscription"> };

let state: AppState | null = null;
let loading: Promise<void> | null = null;
/** Why the first load failed (e.g. "network"), so the page can offer to try again. */
let loadError: string | null = null;

function notify() {
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

const NO_DATA: DataResponse["data"] = { students: [], classes: [], lessons: [], notes: [], cancellations: [] };

function setData(data: DataResponse["data"]) {
    if (!state) return;
    state = { ...state, ...data };
    notify();
}

/** The loaded data, or null while it is still loading (or nobody is logged in). */
export function getState() {
    return state;
}

/** Why loading the data failed, or null (still loading, loaded, or not tried). */
export function getLoadError() {
    return loadError;
}

/** Loads the logged-in teacher and their data (once; later calls share it). */
export function loadAll() {
    if (loadError) {
        // Trying again: show the loading state instead of the error
        loadError = null;
        notify();
    }

    loading ??= Promise.all([
        api<{ user: User; subscription: Subscription }>("GET", "/auth/me"),
        api<DataResponse>("GET", "/data").catch((error) => {
            // The subscription has ended: the server keeps the data locked
            if (error instanceof ApiError && error.status === 402) return { data: NO_DATA };
            throw error;
        }),
    ])
        .then(([me, response]) => {
            state = { user: me.user, subscription: me.subscription, ...response.data };
            notify();
        })
        .catch((error) => {
            // Let a later visit try again (e.g. after logging in)
            loading = null;
            if (error instanceof ApiError && error.status === 401) {
                window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
            } else {
                // The page shows this with a "try again" button
                loadError = error instanceof ApiError ? error.code : "serverError";
                notify();
            }
        });

    return loading;
}

function clearState() {
    state = null;
    loading = null;
    loadError = null;
    notify();
}

/**
 * Runs a change. On failure it shows the error (via ERROR_EVENT) and returns
 * null, so callers only need to check whether it worked.
 */
async function change<T extends DataResponse>(method: string, path: string, body?: unknown) {
    try {
        const response = await api<T>(method, path, body);
        setData(response.data);
        return response;
    } catch (error) {
        const code = error instanceof ApiError ? error.reason : "serverError";
        // The subscription ran out while the app was open
        if (code === "subscriptionRequired" && state) {
            setSubscription({ ...state.subscription, active: false });
        }
        window.dispatchEvent(new CustomEvent(ERROR_EVENT, { detail: code }));
        return null;
    }
}

// ---------- Subscription ----------

/** Locks the app when the subscription has ended, and loads the data again after a renewal. */
function setSubscription(subscription: Subscription) {
    if (!state) return;
    const renewed = subscription.active && !state.subscription.active;
    state = { ...state, subscription, ...(subscription.active ? {} : NO_DATA) };
    notify();
    if (renewed) {
        loading = null;
        void loadAll();
    }
}

/** Plans, subscription and past payments; also refreshes the subscription in the app. */
export async function loadBilling() {
    const billing = await api<Billing>("GET", "/billing");
    setSubscription(billing.subscription);
    return billing;
}

/** Starts paying for a plan; returns the Zarinpal page to send the teacher to. */
export async function startCheckout(plan: PlanId, locale: string) {
    const { url } = await api<{ url: string }>("POST", "/billing/checkout", { plan, locale });
    return url;
}

/** Prices for the home page (no login needed). */
export function loadPlans() {
    return api<{ plans: Plan[]; trialDays: number }>("GET", "/plans");
}

// ---------- Admin panel ----------

export type TeacherStatus = "paid" | "trial" | "expired";

export type AdminOverview = {
    stats: {
        teachers: number;
        newThisMonth: number;
        paid: number;
        trial: number;
        expired: number;
        blocked: number;
        revenueTotal: number;
        revenueThisMonth: number;
    };
    teachers: {
        id: number;
        name: string;
        phone: string;
        createdAt: string;
        subscriptionUntil: string | null;
        status: TeacherStatus;
        /** When an admin blocked the account (null = not blocked). */
        blockedAt: string | null;
        blockedReason: string;
        /** Has a temporary password from an admin and hasn't chosen their own yet */
        mustChangePassword: boolean;
        totalPaid: number;
        students: number;
        classes: number;
    }[];
    payments: {
        id: number;
        teacherId: number;
        teacherName: string;
        teacherPhone: string;
        plan: PlanId;
        price: number;
        status: "pending" | "paid" | "failed";
        refId: string | null;
        cardPan: string | null;
        createdAt: string;
        paidAt: string | null;
    }[];
    grants: { id: number; teacherId: number; teacherName: string; days: number; note: string; createdAt: string }[];
};

export function loadAdminOverview() {
    return api<AdminOverview>("GET", "/admin/overview");
}

export type AdminTeacherDetail = {
    teacher: AdminOverview["teachers"][number];
    data: { students: Student[]; classes: TeachingClass[]; lessons: Lesson[]; notes: Note[] };
    payments: AdminOverview["payments"];
    grants: AdminOverview["grants"];
    accessLog: { id: number; action: "view" | "export"; adminName: string | null; createdAt: string }[];
    blocks: AccountBlock[];
    passwordResets: PasswordReset[];
};

export type PasswordReset = { id: number; adminName: string | null; createdAt: string };

export type AccountBlock = {
    id: number;
    action: "block" | "unblock";
    reason: string;
    adminName: string | null;
    createdAt: string;
};

/** One teacher's whole account, read-only (the server logs every look). */
export function loadTeacherDetail(teacherId: number) {
    return api<AdminTeacherDetail>("GET", `/admin/teachers/${teacherId}`);
}

/** That teacher's backup file, as text (also logged). */
export async function exportTeacher(teacherId: number) {
    return JSON.stringify(await api<object>("GET", `/admin/teachers/${teacherId}/export`), null, 2);
}

/**
 * Blocks a teacher (signed out everywhere at once, can't sign in; data kept)
 * or lets them back in.
 */
export function setTeacherBlocked(teacherId: number, blocked: boolean, reason = "") {
    return api<{ teacher: AdminOverview["teachers"][number]; blocks: AccountBlock[] }>(
        "POST",
        `/admin/teachers/${teacherId}/block`,
        { blocked, reason }
    );
}

/**
 * Makes a temporary password for a teacher who forgot theirs (shown only
 * this once). They are signed out and must choose a new one at sign-in.
 */
export function resetTeacherPassword(teacherId: number) {
    return api<{ password: string; teacher: AdminOverview["teachers"][number]; passwordResets: PasswordReset[] }>(
        "POST",
        `/admin/teachers/${teacherId}/reset-password`,
        {}
    );
}

/** Gives a teacher free days; returns the refreshed overview. */
export function grantDays(teacherId: number, days: number, note: string) {
    return api<AdminOverview>("POST", `/admin/teachers/${teacherId}/grant`, { days, note });
}

// ---------- Account ----------

export async function login(phone: string, password: string) {
    const { user } = await api<{ user: User }>("POST", "/auth/login", { phone, password });
    clearState();
    await loadAll();
    return user;
}

/** Signs in with a temporary password from an admin, choosing a new one at the same time. */
export async function setNewPassword(phone: string, temporaryPassword: string, newPassword: string) {
    const { user } = await api<{ user: User }>("POST", "/auth/new-password", {
        phone,
        password: temporaryPassword,
        newPassword,
    });
    clearState();
    await loadAll();
    return user;
}

/** Sign-up needs an SMS code (code given) when the server has SMS codes on. */
export async function register(name: string, phone: string, password: string, languages: string[], code?: string) {
    const { user } = await api<{ user: User }>("POST", "/auth/register", { name, phone, password, code, languages });
    clearState();
    await loadAll();
    return user;
}

/** Which sign-in features the server offers. */
export async function getAuthOptions() {
    return api<{ smsVerification: boolean }>("GET", "/auth/options");
}

/** Whether this browser is signed in, for the public pages. */
export async function getLoginStatus() {
    return (await api<{ loggedIn: boolean }>("GET", "/auth/status")).loggedIn;
}

/**
 * Texts a 6-digit code to the phone. sent is false for numbers outside Iran
 * at sign-up, which don't need a code.
 */
export async function sendCode(phone: string, purpose: "register" | "reset") {
    return api<{ sent: boolean; resendAfter?: number }>("POST", "/auth/send-code", { phone, purpose });
}

/** Forgot password: the SMS code and a new password; signs in. */
export async function resetPassword(phone: string, code: string, newPassword: string) {
    const { user } = await api<{ user: User }>("POST", "/auth/reset-password", { phone, code, newPassword });
    clearState();
    await loadAll();
    return user;
}

export async function logout() {
    try {
        await api("POST", "/auth/logout", {});
    } finally {
        clearState();
    }
}

export async function updateProfile(changes: { name?: string; languages?: string[] }) {
    try {
        const { user } = await api<{ user: User }>("PATCH", "/me", changes);
        if (state) {
            state = { ...state, user };
            notify();
        }
        return true;
    } catch (error) {
        window.dispatchEvent(
            new CustomEvent(ERROR_EVENT, { detail: error instanceof ApiError ? error.reason : "serverError" })
        );
        return false;
    }
}

async function changePhoto(method: "PUT" | "DELETE", body?: { image: string }) {
    const { user } = await api<{ user: User }>(method, "/me/photo", body);
    if (state) {
        state = { ...state, user };
        notify();
    }
}

/** Saves a photo made by preparePhoto. Throws ApiError. */
export const savePhoto = (image: string) => changePhoto("PUT", { image });
export const removePhoto = () => changePhoto("DELETE");

/** Throws ApiError (e.g. "wrongPassword", "passwordTooShort") so the form can show it. */
export async function changePassword(currentPassword: string, newPassword: string) {
    await api("POST", "/me/password", { currentPassword, newPassword });
}

// ---------- Reading ----------

export function loadLessons(classId: number): Lesson[] {
    return state?.lessons.filter((lesson) => lesson.classId === classId) ?? [];
}

// ---------- Students ----------

export type StudentDetails = Omit<Student, "id" | "status">;
export type ClassDetails = Omit<TeachingClass, "id" | "status" | "createdAt">;

export function addStudent(details: StudentDetails) {
    return change("POST", "/students", details);
}

export function updateStudent(studentId: number, details: StudentDetails) {
    return change("PUT", `/students/${studentId}`, details);
}

/** Making a student inactive also takes them out of their classes (done by the server). */
export function setStudentStatus(studentId: number, status: Status) {
    return change("PATCH", `/students/${studentId}/status`, { status });
}

export function deleteStudent(studentId: number) {
    return change("DELETE", `/students/${studentId}`);
}

// ---------- Classes ----------

export function addClass(details: ClassDetails) {
    return change("POST", "/classes", details);
}

export function updateClass(classId: number, details: ClassDetails) {
    return change("PUT", `/classes/${classId}`, details);
}

export function setClassStatus(classId: number, status: Status) {
    return change("PATCH", `/classes/${classId}/status`, { status });
}

export function deleteClass(classId: number) {
    return change("DELETE", `/classes/${classId}`);
}

// ---------- Lessons ----------

/** Saves the report for one class on one date; the server also updates the class's last page. */
export function saveLesson(
    classId: number,
    date: string,
    report: { duration: number; topic: string; homework: string; lastPage: string }
) {
    return change("PUT", `/classes/${classId}/lessons/${date}`, report);
}

/** Cancels one session, or brings it back; the weekly schedule stays the same. */
export function setSessionCancelled(session: Session, cancelled: boolean) {
    const path = `/classes/${session.classId}/cancellations/${session.date}/${session.start}`;
    return cancelled ? change("PUT", path, {}) : change("DELETE", path);
}

/** Shows a short green "done" message (a key from the "Toasts" messages). */
export function showSuccess(messageKey: string) {
    window.dispatchEvent(new CustomEvent(SUCCESS_EVENT, { detail: messageKey }));
}

export function setHomeworkStatus(lessonId: number, homeworkStatus: Lesson["homeworkStatus"]) {
    return change("PATCH", `/lessons/${lessonId}/homework`, { homeworkStatus });
}

// ---------- Notes ----------

export type NoteDetails = Pick<Note, "title" | "body" | "studentId" | "classId">;

export function addNote(details: NoteDetails) {
    return change("POST", "/notes", details);
}

export function updateNote(noteId: number, details: Partial<NoteDetails & { pinned: boolean }>) {
    return change("PATCH", `/notes/${noteId}`, details);
}

export function deleteNote(noteId: number) {
    return change("DELETE", `/notes/${noteId}`);
}

// ---------- Backup ----------

type Backup = {
    students: unknown[];
    classes: unknown[];
    lessons: unknown[];
    notes: unknown[];
};

export async function exportAllData() {
    const backup = await api<object>("GET", "/export");
    return JSON.stringify(backup, null, 2);
}

/** Saves a backup of everything as a file on this device. */
export async function downloadBackupFile() {
    const blob = new Blob([await exportAllData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ostadnegar-backup-${getLocalDateString(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

/** Replaces all data with a backup file (from this version or the old browser-only one). */
export async function importAllData(text: string) {
    let parsed: { app?: string; version?: number; data?: Record<string, unknown> } & Partial<Backup>;
    try {
        parsed = JSON.parse(text);
    } catch {
        return false;
    }
    if (parsed?.app !== "ostadyar") return false;

    const backup =
        parsed.version === 1 && parsed.data
            ? legacyToBackup((key) => parsed.data?.[key] ?? null, Object.keys(parsed.data))
            : parsed;

    return Boolean(await change("POST", "/import", backup));
}

export function resetAllData() {
    return change("DELETE", "/data");
}

// ---------- Data saved in the browser before accounts existed ----------

const LEGACY_PREFIX = "ostadyar-";

function legacyKeys() {
    try {
        return Object.keys(localStorage).filter((key) => key.startsWith(LEGACY_PREFIX));
    } catch {
        return [];
    }
}

function readLegacy(key: string): unknown {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/** Turns the old browser-only data into a backup the server can import. */
function legacyToBackup(read: (key: string) => unknown, keys: string[]): Backup {
    const asArray = (value: unknown) => (Array.isArray(value) ? value : []);
    const lessons = keys
        .filter((key) => /^ostadyar-class-lessons-\d+$/.test(key))
        .flatMap((key) => {
            const classId = Number(key.split("-").at(-1));
            return asArray(read(key)).map((lesson) => ({ ...lesson, classId }));
        });

    return {
        students: asArray(read("ostadyar-students")),
        classes: asArray(read("ostadyar-classes")).map((item) => ({
            studentIds: [],
            schedule: [],
            ...item,
        })),
        lessons,
        notes: asArray(read("ostadyar-notes")),
    };
}

/** True when this browser still has data from before accounts existed. */
export function hasLegacyData() {
    const students = readLegacy("ostadyar-students");
    const classes = readLegacy("ostadyar-classes");
    return (Array.isArray(students) && students.length > 0) || (Array.isArray(classes) && classes.length > 0);
}

/** Moves the old browser data into the account, replacing what is there. */
export async function importLegacyData() {
    const keys = legacyKeys();
    const ok = Boolean(await change("POST", "/import", legacyToBackup(readLegacy, keys)));
    if (ok) forgetLegacyData();
    return ok;
}

export function forgetLegacyData() {
    legacyKeys().forEach((key) => {
        try {
            localStorage.removeItem(key);
        } catch {
            // nothing to do
        }
    });
    notify();
}

// ---------- Dates and times ----------

export function getLocalDateString(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

/** Parses YYYY-MM-DD as a local date (not UTC). */
export function parseLocalDate(value: string) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
}

export function timeToMinutes(value: string) {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
}

export function getDuration(start: string, end: string) {
    return timeToMinutes(end) - timeToMinutes(start);
}

export type ScheduleConflict = {
    day: string;
    start: string;
    end: string;
    className: string;
};

/**
 * Finds times in `schedule` that overlap each other or another active class.
 * Back-to-back times (one ends at 11:00, the next starts at 11:00) are fine.
 */
export function findScheduleConflicts(
    schedule: ScheduleItem[],
    classes: TeachingClass[],
    ownClassId: number | null,
    ownClassName: string
): ScheduleConflict[] {
    const conflicts: ScheduleConflict[] = [];
    const overlaps = (a: ScheduleItem, b: ScheduleItem) =>
        a.day === b.day &&
        timeToMinutes(a.start) < timeToMinutes(b.end) &&
        timeToMinutes(b.start) < timeToMinutes(a.end);

    schedule.forEach((slot, index) => {
        schedule.slice(index + 1).forEach((other) => {
            if (overlaps(slot, other)) {
                conflicts.push({ ...other, className: ownClassName });
            }
        });

        classes
            .filter((item) => item.id !== ownClassId && item.status === "active")
            .forEach((item) => {
                item.schedule.forEach((other) => {
                    if (overlaps(slot, other)) {
                        conflicts.push({ ...other, className: item.name });
                    }
                });
            });
    });

    return conflicts;
}

/** All sessions of active classes on the given date, sorted by start time. */
export function getSessionsForDate(classes: TeachingClass[], date: Date): Session[] {
    const day = DAY_KEYS[date.getDay()];
    const dateString = getLocalDateString(date);

    return classes
        .filter((item) => item.status === "active")
        .flatMap((item) =>
            item.schedule
                .map((session, index) => ({ session, index }))
                .filter(({ session }) => session.day === day)
                // The slot's index keeps keys unique when a class meets twice a day
                .map(({ session, index }) => ({
                    key: `${item.id}-${dateString}-${index}`,
                    classId: item.id,
                    date: dateString,
                    start: session.start,
                    end: session.end,
                }))
        )
        .sort((a, b) => a.start.localeCompare(b.start));
}

export function isSessionCompleted(session: Session) {
    return loadLessons(session.classId).some((lesson) => lesson.date === session.date);
}

export function isSessionCancelled(session: Session) {
    return (
        state?.cancellations.some(
            (item) => item.classId === session.classId && item.date === session.date && item.start === session.start
        ) ?? false
    );
}

/** The report of the session before this date, to continue from. */
export function previousLessonOf(classId: number, date: string): Lesson | null {
    return (
        loadLessons(classId)
            .filter((lesson) => lesson.date < date)
            .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
    );
}

/** Makes sure a meeting link opens as an external URL. */
export function toExternalUrl(link: string) {
    const trimmed = link.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

// ---------- Sessions without a report ----------

const SKIPPED_KEY = "ostadnegar-skipped-sessions";

/**
 * Sessions marked "not held" before sessions could be cancelled; that was
 * kept in this browser only. New ones are cancelled on the server.
 */
export function loadSkippedSessions(): Set<string> {
    try {
        const value = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? "[]");
        return new Set(Array.isArray(value) ? value.filter((item) => typeof item === "string") : []);
    } catch {
        return new Set();
    }
}

/**
 * Past sessions (newest first) of the last `days` days that have no report,
 * leaving out days before the class was added and cancelled sessions.
 */
export function getUnreportedSessions(classes: TeachingClass[], today: Date, skipped: Set<string>, days = 14) {
    const result: Session[] = [];
    for (let back = 1; back <= days; back += 1) {
        const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
        getSessionsForDate(classes, date).forEach((session) => {
            const added = classes.find((item) => item.id === session.classId)?.createdAt.slice(0, 10) ?? "";
            if (session.date < added) return;
            if (skipped.has(`${session.classId}:${session.date}`)) return;
            if (isSessionCompleted(session) || isSessionCancelled(session)) return;
            result.push(session);
        });
    }
    return result;
}

/** The latest page reached in a class, from its newest report or the class itself. */
export function lastPageOf(classId: number, beforeDate?: string) {
    const latest = loadLessons(classId)
        .filter((lesson) => lesson.lastPage && (!beforeDate || lesson.date < beforeDate))
        .sort((a, b) => b.date.localeCompare(a.date))[0];
    return latest?.lastPage || state?.classes.find((item) => item.id === classId)?.lastPage || "";
}
