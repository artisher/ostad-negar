"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    X,
    Clock3,
    MapPin,
    Video,
    BookOpen,
    NotebookPen,
    Phone,
    Mail,
    ChevronDown,
    ExternalLink,
    CheckCircle2,
    CalendarX2,
    Undo2,
} from "lucide-react";
import {
    getDuration,
    getLocalDateString,
    isSessionCancelled,
    loadLessons,
    parseLocalDate,
    saveLesson,
    previousLessonOf,
    setHomeworkStatus,
    showSuccess,
    timeToMinutes,
    toExternalUrl,
    type Session,
    type Student,
} from "@/lib/storage";
import { useDigits } from "@/lib/digits";
import { useAppData, useNowMinutes } from "@/lib/useAppData";
import { useCancelSession } from "@/lib/useCancelSession";
import ModalPortal from "./ModalPortal";
import { useLanguageName } from "./LanguageField";

export default function SessionDetailsModal({
    session,
    onClose,
}: {
    session: Session;
    onClose: () => void;
}) {
    const t = useTranslations("Session");
    const languageName = useLanguageName();
    const tCancel = useTranslations("Cancel");
    const { cancel, restore } = useCancelSession();
    const now = useNowMinutes();
    const digits = useDigits();
    const locale = useLocale();
    const isPersian = locale === "fa";

    // The parent gives this modal a new key for every session, so the
    // form state below starts fresh each time it opens.
    const { students, classes, version } = useAppData();
    const teachingClass = classes.find((item) => item.id === session.classId) ?? null;
    const members = (teachingClass?.studentIds ?? [])
        .map((id) => students.find((student) => student.id === id))
        .filter((student): student is Student => Boolean(student));

    const lessons = useMemo(
        () => loadLessons(session.classId),
        // version changes whenever a lesson is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session.classId, version]
    );

    // undefined = not chosen yet: a private class shows its one student right away.
    const [chosenStudentId, setChosenStudentId] = useState<number | null | undefined>(undefined);
    const openStudentId =
        chosenStudentId !== undefined ? chosenStudentId : members.length === 1 ? members[0].id : null;
    const [showForm, setShowForm] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [homework, setHomework] = useState("");
    const [lastPage, setLastPage] = useState("");
    const [note, setNote] = useState("");

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const currentLesson = useMemo(
        () => lessons.find((lesson) => lesson.date === session.date) ?? null,
        [lessons, session.date]
    );

    const previousLesson = useMemo(
        () => previousLessonOf(session.classId, session.date),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [lessons, session.classId, session.date]
    );

    const lastPageTaught =
        previousLesson?.lastPage || teachingClass?.lastPage || "";

    const dateLocale = isPersian ? "fa-IR-u-ca-persian" : "en-US";
    const dateLabel = new Intl.DateTimeFormat(dateLocale, {
        weekday: "long",
        day: "numeric",
        month: "long",
    }).format(parseLocalDate(session.date));

    function formatDate(value: string) {
        return new Intl.DateTimeFormat(dateLocale, {
            day: "numeric",
            month: "long",
        }).format(parseLocalDate(value));
    }

    function openForm() {
        setHomework(currentLesson?.homework ?? "");
        setLastPage(currentLesson?.lastPage ?? "");
        setNote(currentLesson?.topic ?? "");
        setShowForm(true);
    }

    async function saveReport() {
        if (isSaving) return;

        // The server keeps "done" homework done when only other parts change,
        // and moves the class's "last page" forward for the newest lesson.
        setIsSaving(true);
        const saved = await saveLesson(session.classId, session.date, {
            duration: getDuration(session.start, session.end),
            topic: note.trim(),
            homework: homework.trim(),
            lastPage: lastPage.trim(),
        });
        setIsSaving(false);

        if (saved) {
            setShowForm(false);
            showSuccess("lessonSaved");
        }
    }

    if (!teachingClass) {
        return null;
    }

    const cancelled = isSessionCancelled(session);
    const todayKey = getLocalDateString(new Date());
    const started =
        session.date < todayKey || (session.date === todayKey && now !== null && timeToMinutes(session.start) <= now);

    const isOnline = teachingClass.location === "online";

    return (
        <ModalPortal>
            <div
                className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
                onClick={onClose}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={teachingClass.name}
                    dir={isPersian ? "rtl" : "ltr"}
                    onClick={(event) => event.stopPropagation()}
                    className="anim-sheet max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
                >
                    {/* Title */}
                    <div className="mb-5 flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-navy">
                                {teachingClass.name}
                            </h2>
                            <p className="mt-1 text-base text-slate-600">
                                {dateLabel}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t("close")}
                            className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
                        >
                            <X size={22} />
                        </button>
                    </div>

                    {cancelled && (
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                            <p className="flex items-center gap-2 text-sm font-bold text-red-700">
                                <CalendarX2 size={19} />
                                {tCancel("notice")}
                            </p>
                            <button
                                type="button"
                                onClick={() => void restore(session)}
                                className="flex items-center gap-2 rounded-lg border border-edge bg-white px-3 py-2 text-sm font-semibold text-navy hover:border-navy"
                            >
                                <Undo2 size={16} />
                                {tCancel("restore")}
                            </button>
                        </div>
                    )}

                    {/* Time, level, type */}
                    <div className="mb-4 grid grid-cols-2 gap-3">
                        <InfoBox label={t("time")}>
                            <span dir="ltr" className="flex items-center gap-2">
                                <Clock3 size={17} />
                                {digits(`${session.start} – ${session.end}`)}
                            </span>
                        </InfoBox>

                        <InfoBox label={t("level")}>
                            {languageName(teachingClass.language)} · {teachingClass.level}
                        </InfoBox>
                    </div>

                    <div className="mb-4 flex flex-wrap gap-2 text-sm">
                        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-700">
                            {t(teachingClass.type)}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-700">
                            {t(teachingClass.location)}
                        </span>
                    </div>

                    {/* Where: meeting link or address */}
                    <div className="mb-4 rounded-xl border border-edge p-4">
                        <p className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                            {isOnline ? <Video size={17} /> : <MapPin size={17} />}
                            {isOnline ? t("meetingLink") : t("address")}
                        </p>

                        {isOnline ? (
                            teachingClass.meetingLink ? (
                                <a
                                    href={toExternalUrl(teachingClass.meetingLink)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-2 rounded-xl bg-mint px-4 py-3.5 text-base font-bold text-on-mint transition hover:bg-mint-2"
                                >
                                    <ExternalLink size={19} />
                                    {t("joinClass")}
                                </a>
                            ) : (
                                <p className="text-base text-slate-500">{t("noLink")}</p>
                            )
                        ) : (
                            <p className="text-base leading-7 text-navy">
                                {teachingClass.address || t("noAddress")}
                            </p>
                        )}
                    </div>

                    {/* Progress and homework */}
                    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-edge p-4">
                            <p className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                                <BookOpen size={17} />
                                {t("progress")}
                            </p>
                            {teachingClass.book && (
                                <p className="text-sm text-slate-600">{teachingClass.book}</p>
                            )}
                            <p className="mt-1 text-lg font-bold text-navy">
                                {lastPageTaught
                                    ? t("untilPage", { page: digits(lastPageTaught) })
                                    : t("noProgress")}
                            </p>
                        </div>

                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                            <p className="mb-2 flex items-center gap-2 text-sm text-amber-800">
                                <NotebookPen size={17} />
                                {t("homeworkForThisSession")}
                            </p>
                            <p className="text-base leading-7 text-amber-950">
                                {previousLesson?.homework || t("noHomework")}
                            </p>
                            {previousLesson?.homework && (
                                <>
                                    <p className="mt-1 text-xs text-amber-700">
                                        {t("assignedOn", { date: formatDate(previousLesson.date) })}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            void setHomeworkStatus(
                                                previousLesson.id,
                                                previousLesson.homeworkStatus === "completed" ? "pending" : "completed"
                                            )
                                        }
                                        aria-pressed={previousLesson.homeworkStatus === "completed"}
                                        className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${previousLesson.homeworkStatus === "completed"
                                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                            : "border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                                            }`}
                                    >
                                        <CheckCircle2 size={16} />
                                        {previousLesson.homeworkStatus === "completed"
                                            ? t("homeworkDone")
                                            : t("markHomeworkDone")}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {previousLesson?.topic && (
                        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <p className="mb-1 text-sm text-emerald-800">
                                {t("lastSessionNote")} · {formatDate(previousLesson.date)}
                            </p>
                            <p className="whitespace-pre-line text-base leading-7 text-navy">{previousLesson.topic}</p>
                        </div>
                    )}

                    {/* Students */}
                    <div className="mb-5">
                        <p className="mb-2 text-base font-bold text-navy">
                            {teachingClass.type === "group"
                                ? t("members", { count: members.length })
                                : t("student")}
                        </p>

                        {members.length === 0 ? (
                            <p className="text-sm text-slate-500">{t("noStudents")}</p>
                        ) : (
                            <div className="space-y-2">
                                {members.map((student) => {
                                    const isOpen = openStudentId === student.id;

                                    return (
                                        <div
                                            key={student.id}
                                            className="overflow-hidden rounded-xl border border-edge"
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setChosenStudentId(isOpen ? null : student.id)
                                                }
                                                aria-expanded={isOpen}
                                                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start hover:bg-slate-50"
                                            >
                                                <span className="flex items-center gap-3">
                                                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft font-bold text-navy">
                                                        {student.name.charAt(0)}
                                                    </span>
                                                    <span className="text-base font-semibold text-navy">
                                                        {student.name}
                                                    </span>
                                                </span>
                                                <ChevronDown
                                                    size={20}
                                                    className={`text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                                                />
                                            </button>

                                            {isOpen && (
                                                <div className="space-y-2 border-t border-edge bg-mist px-4 py-3 text-base">
                                                    <ContactRow
                                                        icon={<Phone size={17} />}
                                                        label={t("phone")}
                                                        value={digits(student.phone)}
                                                        href={student.phone ? `tel:${student.phone.replace(/\s/g, "")}` : undefined}
                                                    />
                                                    <ContactRow
                                                        icon={<Mail size={17} />}
                                                        label={t("email")}
                                                        value={student.email}
                                                        href={student.email ? `mailto:${student.email}` : undefined}
                                                    />
                                                    <p className="text-sm text-slate-500">
                                                        {languageName(student.language)} · {student.level}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Lesson report */}
                    {cancelled ? null : showForm ? (
                        <div className="space-y-4 rounded-xl border border-edge p-4">
                            <h3 className="text-base font-bold text-navy">
                                {t("lessonReport")}
                            </h3>

                            <Field label={t("lastPageInput")}>
                                <input
                                    autoFocus
                                    value={lastPage}
                                    onChange={(event) => setLastPage(event.target.value)}
                                    inputMode="numeric"
                                    placeholder={digits(40)}
                                    className="w-full rounded-xl border border-edge p-3 text-base outline-none focus:border-navy"
                                />
                            </Field>

                            <Field label={t("nextHomework")}>
                                <textarea
                                    value={homework}
                                    onChange={(event) => setHomework(event.target.value)}
                                    rows={2}
                                    placeholder={t("nextHomeworkPlaceholder")}
                                    className="w-full rounded-xl border border-edge p-3 text-base outline-none focus:border-navy"
                                />
                            </Field>

                            <Field label={`${t("sessionNote")} ${t("optional")}`}>
                                <textarea
                                    value={note}
                                    onChange={(event) => setNote(event.target.value)}
                                    rows={2}
                                    maxLength={2000}
                                    placeholder={t("sessionNotePlaceholder")}
                                    className="w-full rounded-xl border border-edge p-3 text-base outline-none focus:border-navy"
                                />
                                <p className="mt-1 text-xs text-slate-500">{t("sessionNoteHint")}</p>
                            </Field>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="flex-1 rounded-xl border border-edge py-3.5 text-base font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    type="button"
                                    onClick={saveReport}
                                    disabled={isSaving}
                                    className="flex-1 rounded-xl bg-navy py-3.5 text-base font-semibold text-white hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {t("save")}
                                </button>
                            </div>
                        </div>
                    ) : currentLesson ? (
                        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                            <p className="flex items-center gap-2 text-base font-bold text-emerald-800">
                                <CheckCircle2 size={19} />
                                {t("held")}
                            </p>
                            {currentLesson.topic && <ReportRow label={t("sessionNote")} value={currentLesson.topic} />}
                            {currentLesson.lastPage && (
                                <ReportRow
                                    label={t("progress")}
                                    value={t("untilPage", { page: digits(currentLesson.lastPage) })}
                                />
                            )}
                            <ReportRow
                                label={t("nextHomework")}
                                value={currentLesson.homework || t("noHomework")}
                            />
                            <button
                                type="button"
                                onClick={openForm}
                                className="w-full rounded-xl border border-edge bg-white py-3.5 text-base font-semibold text-navy hover:bg-slate-50"
                            >
                                {t("editReport")}
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {started && (
                                <button
                                    type="button"
                                    onClick={openForm}
                                    className="w-full rounded-xl bg-navy py-4 text-base font-bold text-white hover:bg-navy-2"
                                >
                                    {t("markHeld")}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => void cancel(session, teachingClass.name)}
                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 py-3.5 text-base font-semibold text-red-700 hover:bg-red-50"
                            >
                                <CalendarX2 size={18} />
                                {tCancel("cancelSession")}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </ModalPortal>
    );
}

function InfoBox({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="text-sm text-slate-500">{label}</p>
            <div className="mt-1.5 text-base font-bold text-navy">{children}</div>
        </div>
    );
}

function ContactRow({
    icon,
    label,
    value,
    href,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    href?: string;
}) {
    return (
        <div className="flex items-center gap-2">
            <span className="text-slate-400">{icon}</span>
            <span className="text-sm text-slate-500">{label}:</span>
            {value && href ? (
                <a href={href} dir="ltr" className="font-semibold text-navy underline-offset-4 hover:underline">
                    {value}
                </a>
            ) : (
                <span className="text-slate-400">—</span>
            )}
        </div>
    );
}

function ReportRow({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 whitespace-pre-line text-base leading-7 text-navy">{value}</p>
        </div>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-medium text-navy">{label}</label>
            {children}
        </div>
    );
}
