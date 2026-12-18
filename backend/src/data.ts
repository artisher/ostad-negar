import type { z } from "zod";
import type { DB } from "./db.js";
import type { Backup, classSchema, lessonSchema, noteSchema, studentSchema } from "./validation.js";

// Every function takes the teacher's userId and only touches that teacher's rows.

export type Student = {
    id: number;
    name: string;
    phone: string;
    email: string;
    language: string;
    level: string;
    /** Price of one session in Toman, or null when not written down */
    sessionFee: number | null;
    status: "active" | "inactive";
};

export type TeachingClass = {
    id: number;
    name: string;
    language: string;
    level: string;
    type: "private" | "group";
    location: "online" | "inPerson";
    meetingLink: string;
    address: string;
    book: string;
    lastPage: string;
    status: "active" | "inactive";
    studentIds: number[];
    schedule: { day: string; start: string; end: string }[];
    /** When the class was added; sessions before it never need a report. */
    createdAt: string;
};

export type Lesson = {
    id: number;
    classId: number;
    date: string;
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

/** One session of a class that will not be held. */
export type Cancellation = { classId: number; date: string; start: string };

type StudentInput = z.infer<typeof studentSchema>;
type ClassInput = z.infer<typeof classSchema>;
type LessonInput = z.infer<typeof lessonSchema>;
type NoteInput = z.infer<typeof noteSchema>;

export class NotFoundError extends Error {}
export class InvalidError extends Error {}

// ---------- Reading ----------

export function listStudents(db: DB, userId: number): Student[] {
    return db
        .prepare(
            `SELECT id, name, phone, email, language, level, session_fee AS sessionFee, status
             FROM students WHERE user_id = ? ORDER BY id DESC`
        )
        .all(userId) as Student[];
}

export function listClasses(db: DB, userId: number): TeachingClass[] {
    const rows = db
        .prepare(
            `SELECT id, name, language, level, type, location, meeting_link AS meetingLink,
                    address, book, last_page AS lastPage, status, created_at AS createdAt
             FROM classes WHERE user_id = ? ORDER BY id DESC`
        )
        .all(userId) as Omit<TeachingClass, "studentIds" | "schedule">[];

    const members = db
        .prepare(
            `SELECT cs.class_id AS classId, cs.student_id AS studentId
             FROM class_students cs JOIN classes c ON c.id = cs.class_id
             WHERE c.user_id = ? ORDER BY cs.position`
        )
        .all(userId) as { classId: number; studentId: number }[];

    const slots = db
        .prepare(
            `SELECT s.class_id AS classId, s.day, s.start, s.end
             FROM class_schedule s JOIN classes c ON c.id = s.class_id
             WHERE c.user_id = ? ORDER BY s.position`
        )
        .all(userId) as { classId: number; day: string; start: string; end: string }[];

    return rows.map((row) => ({
        ...row,
        studentIds: members.filter((m) => m.classId === row.id).map((m) => m.studentId),
        schedule: slots
            .filter((s) => s.classId === row.id)
            .map(({ day, start, end }) => ({ day, start, end })),
    }));
}

export function listLessons(db: DB, userId: number): Lesson[] {
    return db
        .prepare(
            `SELECT l.id, l.class_id AS classId, l.date, l.duration, l.topic, l.homework,
                    l.homework_status AS homeworkStatus, l.last_page AS lastPage, l.created_at AS createdAt
             FROM lessons l JOIN classes c ON c.id = l.class_id
             WHERE c.user_id = ? ORDER BY l.date DESC`
        )
        .all(userId) as Lesson[];
}

export function listNotes(db: DB, userId: number): Note[] {
    const rows = db
        .prepare(
            `SELECT id, title, body, student_id AS studentId, class_id AS classId, pinned,
                    created_at AS createdAt, updated_at AS updatedAt
             FROM notes WHERE user_id = ? ORDER BY updated_at DESC`
        )
        .all(userId) as (Omit<Note, "pinned"> & { pinned: number })[];

    return rows.map((row) => ({ ...row, pinned: row.pinned === 1 }));
}

export function listCancellations(db: DB, userId: number): Cancellation[] {
    return db
        .prepare(
            `SELECT s.class_id AS classId, s.date, s.start
             FROM cancelled_sessions s JOIN classes c ON c.id = s.class_id
             WHERE c.user_id = ? ORDER BY s.date DESC, s.start`
        )
        .all(userId) as Cancellation[];
}

export function getAllData(db: DB, userId: number) {
    return {
        students: listStudents(db, userId),
        classes: listClasses(db, userId),
        lessons: listLessons(db, userId),
        notes: listNotes(db, userId),
        cancellations: listCancellations(db, userId),
    };
}

// ---------- Ownership checks ----------

function ownsStudent(db: DB, userId: number, studentId: number) {
    return Boolean(db.prepare("SELECT 1 FROM students WHERE id = ? AND user_id = ?").get(studentId, userId));
}

function ownsClass(db: DB, userId: number, classId: number) {
    return Boolean(db.prepare("SELECT 1 FROM classes WHERE id = ? AND user_id = ?").get(classId, userId));
}

function requireStudent(db: DB, userId: number, studentId: number) {
    if (!ownsStudent(db, userId, studentId)) throw new NotFoundError("student");
}

function requireClass(db: DB, userId: number, classId: number) {
    if (!ownsClass(db, userId, classId)) throw new NotFoundError("class");
}

// ---------- Students ----------

export function createStudent(db: DB, userId: number, input: StudentInput) {
    const result = db
        .prepare(
            `INSERT INTO students (user_id, name, phone, email, language, level, session_fee, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
        )
        .run(userId, input.name, input.phone, input.email, input.language, input.level, input.sessionFee);
    return Number(result.lastInsertRowid);
}

export function updateStudent(db: DB, userId: number, studentId: number, input: StudentInput) {
    const before = db.prepare("SELECT name FROM students WHERE id = ? AND user_id = ?").get(studentId, userId) as
        | { name: string }
        | undefined;
    if (!before) throw new NotFoundError("student");

    db.transaction(() => {
        db.prepare(
            `UPDATE students SET name = ?, phone = ?, email = ?, language = ?, level = ?, session_fee = ?
             WHERE id = ? AND user_id = ?`
        ).run(input.name, input.phone, input.email, input.language, input.level, input.sessionFee, studentId, userId);

        // Private classes named after them ("Sara · English B2") get the new name too
        if (before.name !== input.name) {
            const prefix = `${before.name} · `;
            const classes = db
                .prepare(
                    `SELECT c.id, c.name FROM classes c JOIN class_students cs ON cs.class_id = c.id
                     WHERE cs.student_id = ? AND c.user_id = ? AND c.type = 'private'`
                )
                .all(studentId, userId) as { id: number; name: string }[];
            const rename = db.prepare("UPDATE classes SET name = ? WHERE id = ?");
            for (const item of classes) {
                if (!item.name.startsWith(prefix)) continue;
                rename.run(`${input.name} · ${item.name.slice(prefix.length)}`.slice(0, 100).trim(), item.id);
            }
        }
    })();
}

/** An inactive student no longer attends, so they also leave their classes. */
export function setStudentStatus(db: DB, userId: number, studentId: number, status: Student["status"]) {
    requireStudent(db, userId, studentId);
    db.transaction(() => {
        db.prepare("UPDATE students SET status = ? WHERE id = ? AND user_id = ?").run(status, studentId, userId);
        if (status === "inactive") {
            db.prepare("DELETE FROM class_students WHERE student_id = ?").run(studentId);
        }
    })();
}

export function deleteStudent(db: DB, userId: number, studentId: number) {
    requireStudent(db, userId, studentId);
    // Class memberships go with it; notes keep their text but lose the link.
    db.prepare("DELETE FROM students WHERE id = ? AND user_id = ?").run(studentId, userId);
}

// ---------- Classes ----------

function writeClassChildren(db: DB, classId: number, input: Pick<ClassInput, "studentIds" | "schedule">) {
    db.prepare("DELETE FROM class_students WHERE class_id = ?").run(classId);
    db.prepare("DELETE FROM class_schedule WHERE class_id = ?").run(classId);

    const addMember = db.prepare("INSERT INTO class_students (class_id, student_id, position) VALUES (?, ?, ?)");
    [...new Set(input.studentIds)].forEach((studentId, position) => addMember.run(classId, studentId, position));

    const addSlot = db.prepare(
        "INSERT INTO class_schedule (class_id, day, start, end, position) VALUES (?, ?, ?, ?, ?)"
    );
    input.schedule.forEach((slot, position) => addSlot.run(classId, slot.day, slot.start, slot.end, position));
}

function checkStudents(db: DB, userId: number, studentIds: number[]) {
    if (studentIds.some((id) => !ownsStudent(db, userId, id))) {
        throw new InvalidError("unknownStudent");
    }
}

export function createClass(db: DB, userId: number, input: ClassInput) {
    checkStudents(db, userId, input.studentIds);

    return db.transaction(() => {
        const result = db
            .prepare(
                `INSERT INTO classes (user_id, name, language, level, type, location, meeting_link,
                                      address, book, last_page, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
            )
            .run(
                userId,
                input.name,
                input.language,
                input.level,
                input.type,
                input.location,
                input.meetingLink,
                input.address,
                input.book,
                input.lastPage
            );
        const classId = Number(result.lastInsertRowid);
        writeClassChildren(db, classId, input);
        return classId;
    })();
}

export function updateClass(db: DB, userId: number, classId: number, input: ClassInput) {
    requireClass(db, userId, classId);
    checkStudents(db, userId, input.studentIds);

    db.transaction(() => {
        db.prepare(
            `UPDATE classes SET name = ?, language = ?, level = ?, type = ?, location = ?,
                    meeting_link = ?, address = ?, book = ?, last_page = ?
             WHERE id = ? AND user_id = ?`
        ).run(
            input.name,
            input.language,
            input.level,
            input.type,
            input.location,
            input.meetingLink,
            input.address,
            input.book,
            input.lastPage,
            classId,
            userId
        );
        writeClassChildren(db, classId, input);
    })();
}

export function setClassStatus(db: DB, userId: number, classId: number, status: TeachingClass["status"]) {
    requireClass(db, userId, classId);
    db.prepare("UPDATE classes SET status = ? WHERE id = ? AND user_id = ?").run(status, classId, userId);
}

export function deleteClass(db: DB, userId: number, classId: number) {
    requireClass(db, userId, classId);
    // Schedule, members and lesson reports go with it.
    db.prepare("DELETE FROM classes WHERE id = ? AND user_id = ?").run(classId, userId);
}

// ---------- Lessons ----------

/** Saves the report for one class on one date (creates or replaces it). */
export function saveLesson(db: DB, userId: number, classId: number, date: string, input: LessonInput) {
    requireClass(db, userId, classId);

    const existing = db
        .prepare("SELECT homework, homework_status AS homeworkStatus FROM lessons WHERE class_id = ? AND date = ?")
        .get(classId, date) as { homework: string; homeworkStatus: Lesson["homeworkStatus"] } | undefined;

    // No homework means nothing to check. Editing other parts of the report
    // keeps "done"; new homework starts as not done.
    const homeworkStatus =
        input.homeworkStatus ??
        (!input.homework
            ? "completed"
            : existing && existing.homework === input.homework
                ? existing.homeworkStatus
                : "pending");

    db.transaction(() => {
        db.prepare(
            `INSERT INTO lessons (class_id, date, duration, topic, homework, homework_status, last_page)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (class_id, date) DO UPDATE SET
                duration = excluded.duration, topic = excluded.topic, homework = excluded.homework,
                homework_status = excluded.homework_status, last_page = excluded.last_page`
        ).run(classId, date, input.duration, input.topic, input.homework, homeworkStatus, input.lastPage);

        // Keep the class's "last page" in step with its newest lesson.
        const newest = db
            .prepare("SELECT date FROM lessons WHERE class_id = ? ORDER BY date DESC LIMIT 1")
            .get(classId) as { date: string };
        if (input.lastPage && newest.date === date) {
            db.prepare("UPDATE classes SET last_page = ? WHERE id = ?").run(input.lastPage, classId);
        }
    })();
}

export function setHomeworkStatus(db: DB, userId: number, lessonId: number, status: Lesson["homeworkStatus"]) {
    const result = db
        .prepare(
            `UPDATE lessons SET homework_status = ?
             WHERE id = ? AND class_id IN (SELECT id FROM classes WHERE user_id = ?)`
        )
        .run(status, lessonId, userId);
    if (result.changes === 0) throw new NotFoundError("lesson");
}

/** Cancels one session, or brings it back. The weekly schedule doesn't change. */
export function setCancelled(
    db: DB,
    userId: number,
    { classId, date, start }: Cancellation,
    cancelled: boolean
) {
    requireClass(db, userId, classId);
    db.prepare(
        cancelled
            ? "INSERT OR IGNORE INTO cancelled_sessions (class_id, date, start) VALUES (?, ?, ?)"
            : "DELETE FROM cancelled_sessions WHERE class_id = ? AND date = ? AND start = ?"
    ).run(classId, date, start);
}

// ---------- Notes ----------

function checkNoteLinks(db: DB, userId: number, input: Partial<NoteInput>) {
    if (input.studentId != null && !ownsStudent(db, userId, input.studentId)) throw new InvalidError("unknownStudent");
    if (input.classId != null && !ownsClass(db, userId, input.classId)) throw new InvalidError("unknownClass");
}

export function createNote(db: DB, userId: number, input: NoteInput) {
    checkNoteLinks(db, userId, input);
    const now = new Date().toISOString();
    const result = db
        .prepare(
            `INSERT INTO notes (user_id, title, body, student_id, class_id, pinned, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(userId, input.title, input.body, input.studentId, input.classId, input.pinned ? 1 : 0, now, now);
    return Number(result.lastInsertRowid);
}

export function updateNote(db: DB, userId: number, noteId: number, input: Partial<NoteInput>) {
    checkNoteLinks(db, userId, input);

    const current = db
        .prepare(
            `SELECT title, body, student_id AS studentId, class_id AS classId, pinned
             FROM notes WHERE id = ? AND user_id = ?`
        )
        .get(noteId, userId) as (Omit<NoteInput, "pinned"> & { pinned: number }) | undefined;
    if (!current) throw new NotFoundError("note");

    const next = { ...current, pinned: current.pinned === 1, ...input };
    // Pinning alone doesn't count as editing the note
    const contentChanged = ["title", "body", "studentId", "classId"].some((key) => key in input);

    db.prepare(
        `UPDATE notes SET title = ?, body = ?, student_id = ?, class_id = ?, pinned = ?,
                updated_at = CASE WHEN ? THEN ? ELSE updated_at END
         WHERE id = ? AND user_id = ?`
    ).run(
        next.title,
        next.body,
        next.studentId,
        next.classId,
        next.pinned ? 1 : 0,
        contentChanged ? 1 : 0,
        new Date().toISOString(),
        noteId,
        userId
    );
}

export function deleteNote(db: DB, userId: number, noteId: number) {
    const result = db.prepare("DELETE FROM notes WHERE id = ? AND user_id = ?").run(noteId, userId);
    if (result.changes === 0) throw new NotFoundError("note");
}

// ---------- Backup ----------

export function deleteAllData(db: DB, userId: number) {
    db.transaction(() => {
        db.prepare("DELETE FROM notes WHERE user_id = ?").run(userId);
        db.prepare("DELETE FROM classes WHERE user_id = ?").run(userId);
        db.prepare("DELETE FROM students WHERE user_id = ?").run(userId);
    })();
}

/** Replaces the teacher's data with a backup. Old ids are mapped to new ones. */
export function importBackup(db: DB, userId: number, backup: Backup) {
    db.transaction(() => {
        deleteAllData(db, userId);

        const studentIds = new Map<number, number>();
        const addStudent = db.prepare(
            `INSERT INTO students (user_id, name, phone, email, language, level, session_fee, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        // Oldest first, so the newest ends up on top like before
        [...backup.students].reverse().forEach((student) => {
            const result = addStudent.run(
                userId,
                student.name,
                student.phone,
                student.email,
                student.language,
                student.level,
                student.sessionFee,
                student.status
            );
            studentIds.set(student.id, Number(result.lastInsertRowid));
        });

        const classIds = new Map<number, number>();
        const addClass = db.prepare(
            `INSERT INTO classes (user_id, name, language, level, type, location, meeting_link,
                                  address, book, last_page, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        [...backup.classes].reverse().forEach((item) => {
            const result = addClass.run(
                userId,
                item.name,
                item.language,
                item.level,
                item.type,
                item.location,
                item.meetingLink,
                item.address,
                item.book,
                item.lastPage,
                item.status
            );
            const classId = Number(result.lastInsertRowid);
            classIds.set(item.id, classId);
            writeClassChildren(db, classId, {
                studentIds: item.studentIds
                    .map((id) => studentIds.get(id))
                    .filter((id): id is number => id !== undefined)
                    .slice(0, item.type === "private" ? 1 : undefined),
                schedule: item.schedule,
            });
        });

        const addLesson = db.prepare(
            `INSERT OR REPLACE INTO lessons (class_id, date, duration, topic, homework, homework_status, last_page, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        backup.lessons.forEach((lesson) => {
            const classId = classIds.get(lesson.classId);
            if (classId === undefined) return;
            addLesson.run(
                classId,
                lesson.date,
                lesson.duration,
                lesson.topic,
                lesson.homework,
                lesson.homeworkStatus,
                lesson.lastPage,
                lesson.createdAt || new Date().toISOString()
            );
        });

        backup.cancellations.forEach((item) => {
            const classId = classIds.get(item.classId);
            if (classId !== undefined) setCancelled(db, userId, { ...item, classId }, true);
        });

        const addNote = db.prepare(
            `INSERT INTO notes (user_id, title, body, student_id, class_id, pinned, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        backup.notes.forEach((note) => {
            const now = new Date().toISOString();
            addNote.run(
                userId,
                note.title,
                note.body,
                note.studentId === null ? null : (studentIds.get(note.studentId) ?? null),
                note.classId === null ? null : (classIds.get(note.classId) ?? null),
                note.pinned ? 1 : 0,
                note.createdAt || now,
                note.updatedAt || note.createdAt || now
            );
        });
    })();
}
