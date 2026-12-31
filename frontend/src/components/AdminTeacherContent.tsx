"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    AlertTriangle,
    ArrowRight,
    Ban,
    BookOpen,
    CheckCircle2,
    ClipboardList,
    Copy,
    CreditCard,
    Download,
    Eye,
    Gift,
    History,
    KeyRound,
    MapPin,
    NotebookPen,
    Pin,
    ShieldOff,
    Unlock,
    Users,
    Video,
    X,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { GiftDialog } from "./AdminPageContent";
import { useLanguageName } from "./LanguageField";
import { useAppData } from "@/lib/useAppData";
import {
    ApiError,
    DAY_KEYS,
    exportTeacher,
    findScheduleConflicts,
    getLocalDateString,
    loadTeacherDetail,
    parseLocalDate,
    resetTeacherPassword,
    setTeacherBlocked,
    type AccountBlock,
    type AdminTeacherDetail,
} from "@/lib/storage";

type Tab = "students" | "classes" | "lessons" | "notes" | "payments" | "log";

const STATUS_STYLES = {
    paid: "bg-emerald-50 text-emerald-700",
    trial: "bg-blue-50 text-blue-700",
    expired: "bg-red-50 text-red-700",
};

/** Read-only look at one teacher's account, for finding and explaining problems. */
export default function AdminTeacherContent({ teacherId }: { teacherId: string }) {
    const languageName = useLanguageName();
    const t = useTranslations("AdminTeacher");
    const tAdmin = useTranslations("Admin");
    const tErrors = useTranslations("Errors");
    const locale = useLocale();
    const { user, isLoaded } = useAppData();
    const isAdmin = user?.isAdmin === true;

    const [detail, setDetail] = useState<AdminTeacherDetail | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [tab, setTab] = useState<Tab>("classes");
    const [isGiftOpen, setIsGiftOpen] = useState(false);
    const [isBlockOpen, setIsBlockOpen] = useState(false);
    const [isResetOpen, setIsResetOpen] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        if (!isAdmin) return;
        loadTeacherDetail(Number(teacherId))
            .then(setDetail)
            .catch((caught) => setError(caught instanceof ApiError ? caught.reason : "serverError"));
    }, [isAdmin, teacherId]);

    const numberFormat = useMemo(() => new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US"), [locale]);
    const calendarLocale = locale === "fa" ? "fa-IR-u-ca-persian" : "en-US";
    const dateFormat = useMemo(
        () => new Intl.DateTimeFormat(calendarLocale, { day: "numeric", month: "short", year: "numeric" }),
        [calendarLocale]
    );
    const dateTimeFormat = useMemo(
        () =>
            new Intl.DateTimeFormat(calendarLocale, {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            }),
        [calendarLocale]
    );
    const weekdayName = useMemo(() => {
        const format = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", { weekday: "long" });
        // 7 January 2024 was a Sunday, the first of DAY_KEYS
        return (day: string) => format.format(new Date(2024, 0, 7 + DAY_KEYS.indexOf(day)));
    }, [locale]);

    const formatDate = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : "—");
    const toman = (amount: number) => tAdmin("toman", { amount: numberFormat.format(amount) });

    // Things that look wrong in the data, so the admin doesn't have to hunt for them
    const problems = useMemo(() => {
        if (!detail) return [];
        const { students, classes, notes } = detail.data;
        const list: string[] = [];
        const studentById = new Map(students.map((student) => [student.id, student]));

        for (const item of classes) {
            for (const id of item.studentIds) {
                const student = studentById.get(id);
                if (!student) list.push(t("problemMissingStudent", { className: item.name, id }));
                else if (student.status === "inactive")
                    list.push(t("problemInactiveStudent", { className: item.name, student: student.name }));
            }
            if (item.type === "private" && item.studentIds.length > 1) {
                list.push(t("problemPrivateMany", { className: item.name }));
            }
            if (item.status === "active" && item.schedule.length === 0) {
                list.push(t("problemNoSchedule", { className: item.name }));
            }
            if (item.status === "active") {
                // An overlap between two classes is found from both sides; report it once
                const laterClasses = classes.filter((other) => other.id > item.id);
                for (const conflict of findScheduleConflicts(item.schedule, laterClasses, item.id, item.name)) {
                    list.push(
                        t("problemConflict", {
                            className: item.name,
                            other: conflict.className,
                            day: weekdayName(conflict.day),
                            time: `${conflict.start}–${conflict.end}`,
                        })
                    );
                }
            }
        }
        for (const note of notes) {
            if (note.studentId !== null && !studentById.has(note.studentId)) {
                list.push(t("problemNoteStudent", { title: note.title }));
            }
        }
        return list;
    }, [detail, t, weekdayName]);

    async function downloadBackup() {
        if (!detail) return;
        setIsExporting(true);
        try {
            const blob = new Blob([await exportTeacher(detail.teacher.id)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `ostadnegar-teacher-${detail.teacher.id}-${getLocalDateString(new Date())}.json`;
            link.click();
            URL.revokeObjectURL(url);
            setDetail((current) =>
                current
                    ? {
                          ...current,
                          accessLog: [
                              { id: -Date.now(), action: "export", adminName: user?.name ?? null, createdAt: new Date().toISOString() },
                              ...current.accessLog,
                          ],
                      }
                    : current
            );
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(code);
        } finally {
            setIsExporting(false);
        }
    }

    if (isLoaded && !isAdmin) {
        return (
            <div className="anim-pop mx-auto mt-16 max-w-md rounded-2xl border border-line bg-white p-8 text-center">
                <ShieldOff size={36} className="mx-auto text-slate-400" />
                <p className="mt-4 text-sm text-slate-600">{tAdmin("notAllowed")}</p>
            </div>
        );
    }

    if (error && !detail) {
        return (
            <div className="space-y-4">
                <BackLink label={t("back")} />
                <p role="alert" className="anim-pop flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertTriangle size={17} />
                    {error === "notFound" ? t("notFound") : tErrors.has(error) ? tErrors(error) : tErrors("serverError")}
                </p>
            </div>
        );
    }

    if (!detail) {
        return (
            <div className="space-y-4">
                <BackLink label={t("back")} />
                <div className="h-40 animate-pulse rounded-2xl border border-line bg-white" />
                <div className="h-72 animate-pulse rounded-2xl border border-line bg-white" />
            </div>
        );
    }

    const { teacher, data } = detail;
    const studentName = (id: number | null) => data.students.find((student) => student.id === id)?.name;
    const className = (id: number | null) => data.classes.find((item) => item.id === id)?.name;
    const lessons = [...data.lessons].sort((a, b) => b.date.localeCompare(a.date));
    // Blocks and password resets, newest first
    const adminActions = [
        ...detail.blocks.map((entry) => ({ ...entry, key: `b${entry.id}` })),
        ...detail.passwordResets.map((entry) => ({ ...entry, key: `r${entry.id}`, action: "reset" as const, reason: "" })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const tabs: { key: Tab; label: string; count: number; icon: React.ReactNode }[] = [
        { key: "classes", label: t("tabClasses"), count: data.classes.length, icon: <BookOpen size={15} /> },
        { key: "students", label: t("tabStudents"), count: data.students.length, icon: <Users size={15} /> },
        { key: "lessons", label: t("tabLessons"), count: data.lessons.length, icon: <ClipboardList size={15} /> },
        { key: "notes", label: t("tabNotes"), count: data.notes.length, icon: <NotebookPen size={15} /> },
        { key: "payments", label: t("tabPayments"), count: detail.payments.length, icon: <CreditCard size={15} /> },
        {
            key: "log",
            label: t("tabLog"),
            count: detail.accessLog.length + detail.grants.length + detail.blocks.length + detail.passwordResets.length,
            icon: <History size={15} />,
        },
    ];

    return (
        <div className="space-y-6">
            <BackLink label={t("back")} />

            {/* Who */}
            <section className="anim-rise flex flex-col gap-5 rounded-2xl border border-line bg-white p-6 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                    <span className="anim-pop flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy text-xl font-bold text-white">
                        {teacher.name.trim().charAt(0)}
                    </span>
                    <div className="min-w-0">
                        <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-navy">
                            {teacher.name}
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[teacher.status]}`}>
                                {tAdmin(`status_${teacher.status}`)}
                            </span>
                            {teacher.blockedAt && (
                                <span className="anim-pop inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                                    <Ban size={12} />
                                    {tAdmin("status_blocked")}
                                </span>
                            )}
                            {teacher.mustChangePassword && (
                                <span
                                    title={t("temporaryPasswordHint")}
                                    className="anim-pop inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800"
                                >
                                    <KeyRound size={12} />
                                    {t("temporaryPassword")}
                                </span>
                            )}
                        </h1>
                        <p dir="ltr" className="mt-1 text-start text-sm text-slate-500">
                            {teacher.phone}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                            {t("summary", {
                                joined: formatDate(teacher.createdAt),
                                until: formatDate(teacher.subscriptionUntil),
                                paid: teacher.totalPaid > 0 ? toman(teacher.totalPaid) : "—",
                            })}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setNotice(null);
                            setIsGiftOpen(true);
                        }}
                        className="group flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-navy transition hover:border-navy"
                    >
                        <Gift size={16} className="transition-transform group-hover:-rotate-12 group-hover:scale-125" />
                        {tAdmin("gift")}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setNotice(null);
                            setIsResetOpen(true);
                        }}
                        className="flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-navy transition hover:border-navy"
                    >
                        <KeyRound size={16} />
                        {t("resetPassword")}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setNotice(null);
                            setIsBlockOpen(true);
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                            teacher.blockedAt
                                ? "border-emerald-200 text-emerald-700 hover:border-emerald-500 hover:bg-emerald-50"
                                : "border-red-200 text-red-700 hover:border-red-500 hover:bg-red-50"
                        }`}
                    >
                        {teacher.blockedAt ? <Unlock size={16} /> : <Ban size={16} />}
                        {teacher.blockedAt ? t("unblock") : t("block")}
                    </button>
                    <button
                        type="button"
                        onClick={downloadBackup}
                        disabled={isExporting}
                        className="flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-2 disabled:opacity-40"
                    >
                        <Download size={16} />
                        {t("downloadBackup")}
                    </button>
                </div>
            </section>

            {teacher.blockedAt && (
                <div role="status" className="anim-pop flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    <Ban size={18} className="mt-0.5 shrink-0" />
                    <div>
                        <p className="font-semibold">{t("blockedBanner", { date: formatDate(teacher.blockedAt) })}</p>
                        {teacher.blockedReason && <p className="mt-1 text-red-700">{t("blockedReason", { reason: teacher.blockedReason })}</p>}
                    </div>
                </div>
            )}

            <p className="anim-rise flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-3 text-xs leading-6 text-slate-600" style={{ animationDelay: "60ms" }}>
                <Eye size={15} className="mt-1 shrink-0" />
                {t("readOnlyNote")}
            </p>

            {notice && (
                <p role="status" className="anim-pop flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <CheckCircle2 size={17} className="anim-check" />
                    {notice}
                </p>
            )}

            {/* Health check */}
            <section
                className={`anim-rise rounded-2xl border p-5 ${problems.length ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}
                style={{ animationDelay: "120ms" }}
            >
                <h2 className={`flex items-center gap-2 text-sm font-bold ${problems.length ? "text-amber-900" : "text-emerald-800"}`}>
                    {problems.length ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
                    {problems.length ? t("problemsFound", { count: numberFormat.format(problems.length) }) : t("noProblems")}
                </h2>
                {problems.length > 0 && (
                    <ul className="anim-stagger mt-3 space-y-1.5 text-sm text-amber-900">
                        {problems.map((problem, index) => (
                            <li key={index} className="flex items-start gap-2">
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                {problem}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* Data */}
            <section className="anim-rise rounded-2xl border border-line bg-white" style={{ animationDelay: "180ms" }}>
                <div className="flex gap-1 overflow-x-auto border-b border-line p-2">
                    {tabs.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setTab(item.key)}
                            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                                tab === item.key ? "bg-navy text-white" : "text-slate-500 hover:bg-slate-50"
                            }`}
                        >
                            {item.icon}
                            {item.label}
                            <span className={`text-xs ${tab === item.key ? "text-white/60" : "text-slate-400"}`}>
                                {numberFormat.format(item.count)}
                            </span>
                        </button>
                    ))}
                </div>

                <div key={tab} className="anim-fade p-4">
                    {tab === "classes" &&
                        (data.classes.length === 0 ? (
                            <Empty text={tAdmin("empty")} />
                        ) : (
                            <div className="anim-stagger grid gap-4 lg:grid-cols-2">
                                {data.classes.map((item) => (
                                    <article key={item.id} className="rounded-xl border border-line p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <h3 className="font-bold text-navy">{item.name}</h3>
                                            <span className="text-xs text-slate-400">#{item.id}</span>
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                                            <Chip>{`${languageName(item.language)} · ${item.level}`}</Chip>
                                            <Chip>{t(item.type)}</Chip>
                                            <Chip>{t(item.location)}</Chip>
                                            <Chip tone={item.status === "active" ? "green" : "gray"}>{t(item.status)}</Chip>
                                        </div>

                                        <dl className="mt-4 space-y-2 text-sm">
                                            <Row label={t("students")}>
                                                {item.studentIds.length === 0
                                                    ? "—"
                                                    : item.studentIds.map((id, index) => (
                                                          <span key={id}>
                                                              {index > 0 && "، "}
                                                              {studentName(id) ?? <span className="text-red-700">#{id}?</span>}
                                                          </span>
                                                      ))}
                                            </Row>
                                            <Row label={t("schedule")}>
                                                {item.schedule.length === 0
                                                    ? "—"
                                                    : item.schedule.map((slot, index) => (
                                                          <span key={index} className="block">
                                                              {weekdayName(slot.day)} <span dir="ltr">{slot.start}–{slot.end}</span>
                                                          </span>
                                                      ))}
                                            </Row>
                                            {(item.book || item.lastPage) && (
                                                <Row label={t("book")}>
                                                    {[item.book, item.lastPage && t("lastPage", { page: item.lastPage })].filter(Boolean).join(" · ")}
                                                </Row>
                                            )}
                                            {item.location === "online" && item.meetingLink && (
                                                <Row label={<Video size={14} />}>
                                                    <span dir="ltr" className="break-all">
                                                        {item.meetingLink}
                                                    </span>
                                                </Row>
                                            )}
                                            {item.location === "inPerson" && item.address && (
                                                <Row label={<MapPin size={14} />}>{item.address}</Row>
                                            )}
                                            <Row label={t("tabLessons")}>
                                                {numberFormat.format(data.lessons.filter((lesson) => lesson.classId === item.id).length)}
                                            </Row>
                                        </dl>
                                    </article>
                                ))}
                            </div>
                        ))}

                    {tab === "students" &&
                        (data.students.length === 0 ? (
                            <Empty text={tAdmin("empty")} />
                        ) : (
                            <Table head={[t("name"), t("contact"), t("languageLevel"), t("inClasses"), t("status")]}>
                                {data.students.map((student) => {
                                    const inClasses = data.classes.filter((item) => item.studentIds.includes(student.id));
                                    return (
                                        <tr key={student.id} className="transition hover:bg-haze">
                                            <td className="px-4 py-3 font-semibold text-navy">
                                                {student.name} <span className="text-xs font-normal text-slate-400">#{student.id}</span>
                                            </td>
                                            <td dir="ltr" className="px-4 py-3 text-start text-xs text-slate-500">
                                                {[student.phone, student.email].filter(Boolean).join(" · ") || "—"}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {languageName(student.language)} · {student.level}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {inClasses.map((item) => item.name).join("، ") || "—"}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Chip tone={student.status === "active" ? "green" : "gray"}>{t(student.status)}</Chip>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </Table>
                        ))}

                    {tab === "lessons" &&
                        (lessons.length === 0 ? (
                            <Empty text={tAdmin("empty")} />
                        ) : (
                            <Table head={[t("date"), t("class"), t("topic"), t("duration"), t("homework"), t("page")]}>
                                {lessons.map((lesson) => (
                                    <tr key={lesson.id} className="align-top transition hover:bg-haze">
                                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                            {dateFormat.format(parseLocalDate(lesson.date))}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-navy">
                                            {className(lesson.classId) ?? `#${lesson.classId}`}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">{lesson.topic || "—"}</td>
                                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                            {t("minutes", { count: numberFormat.format(lesson.duration) })}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {lesson.homework ? (
                                                <>
                                                    {lesson.homework}{" "}
                                                    <Chip tone={lesson.homeworkStatus === "completed" ? "green" : "amber"}>
                                                        {t(lesson.homeworkStatus === "completed" ? "homeworkDone" : "homeworkPending")}
                                                    </Chip>
                                                </>
                                            ) : (
                                                "—"
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">{lesson.lastPage || "—"}</td>
                                    </tr>
                                ))}
                            </Table>
                        ))}

                    {tab === "notes" &&
                        (data.notes.length === 0 ? (
                            <Empty text={tAdmin("empty")} />
                        ) : (
                            <div className="anim-stagger grid gap-3 md:grid-cols-2">
                                {data.notes.map((note) => (
                                    <article
                                        key={note.id}
                                        className={`rounded-xl border p-4 ${note.pinned ? "border-amber-300" : "border-line"}`}
                                    >
                                        <h3 className="flex items-center gap-2 font-bold text-navy">
                                            {note.pinned && <Pin size={14} className="text-amber-600" />}
                                            {note.title}
                                        </h3>
                                        {note.body && (
                                            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">{note.body}</p>
                                        )}
                                        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                                            {note.studentId !== null && (
                                                <Chip>{studentName(note.studentId) ?? `#${note.studentId}?`}</Chip>
                                            )}
                                            {note.classId !== null && <Chip>{className(note.classId) ?? `#${note.classId}?`}</Chip>}
                                            <span className="text-slate-400">{formatDate(note.updatedAt)}</span>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        ))}

                    {tab === "payments" &&
                        (detail.payments.length === 0 ? (
                            <Empty text={tAdmin("empty")} />
                        ) : (
                            <Table head={[tAdmin("date"), tAdmin("plan"), tAdmin("amount"), tAdmin("status"), tAdmin("refId")]}>
                                {detail.payments.map((payment) => (
                                    <tr key={payment.id} className="transition hover:bg-haze">
                                        <td className="px-4 py-3 text-slate-600">{formatDate(payment.paidAt ?? payment.createdAt)}</td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {tAdmin("planName", { months: numberFormat.format(Number(payment.plan.replace("m", ""))) })}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-navy">{toman(payment.price)}</td>
                                        <td className="px-4 py-3">
                                            <Chip tone={payment.status === "paid" ? "green" : payment.status === "pending" ? "amber" : "gray"}>
                                                {tAdmin(`payment_${payment.status}`)}
                                            </Chip>
                                        </td>
                                        <td dir="ltr" className="px-4 py-3 text-start text-xs text-slate-500">
                                            {payment.refId ?? "—"}
                                        </td>
                                    </tr>
                                ))}
                            </Table>
                        ))}

                    {tab === "log" && (
                        <div className="grid gap-6 lg:grid-cols-2">
                            <div>
                                <h3 className="mb-3 text-sm font-bold text-navy">{t("accessLog")}</h3>
                                <ul className="anim-stagger space-y-2 text-sm">
                                    {detail.accessLog.map((entry) => (
                                        <li key={entry.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
                                            {entry.action === "export" ? <Download size={14} /> : <Eye size={14} />}
                                            <span className="flex-1">
                                                {t(entry.action === "export" ? "logExport" : "logView", { admin: entry.adminName ?? "—" })}
                                            </span>
                                            <span className="text-xs text-slate-400">{dateTimeFormat.format(new Date(entry.createdAt))}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div>
                                <h3 className="mb-3 text-sm font-bold text-navy">{tAdmin("tabGrants")}</h3>
                                {detail.grants.length === 0 ? (
                                    <Empty text={tAdmin("empty")} />
                                ) : (
                                    <ul className="anim-stagger space-y-2 text-sm">
                                        {detail.grants.map((grant) => (
                                            <li key={grant.id} className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
                                                <Gift size={14} />
                                                <span className="flex-1">
                                                    +{tAdmin("days", { days: numberFormat.format(grant.days) })}
                                                    {grant.note && ` · ${grant.note}`}
                                                </span>
                                                <span className="text-xs text-emerald-700/70">{formatDate(grant.createdAt)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {adminActions.length > 0 && (
                                    <>
                                        <h3 className="mb-3 mt-6 text-sm font-bold text-navy">{t("adminActions")}</h3>
                                        <ul className="anim-stagger space-y-2 text-sm">
                                            {adminActions.map((entry) => (
                                                <li
                                                    key={entry.key}
                                                    className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                                                        entry.action === "block"
                                                            ? "bg-red-50 text-red-800"
                                                            : entry.action === "reset"
                                                              ? "bg-amber-50 text-amber-900"
                                                              : "bg-slate-50 text-slate-600"
                                                    }`}
                                                >
                                                    {entry.action === "block" ? (
                                                        <Ban size={14} />
                                                    ) : entry.action === "reset" ? (
                                                        <KeyRound size={14} />
                                                    ) : (
                                                        <Unlock size={14} />
                                                    )}
                                                    <span className="flex-1">
                                                        {t(
                                                            entry.action === "block"
                                                                ? "logBlock"
                                                                : entry.action === "reset"
                                                                  ? "logReset"
                                                                  : "logUnblock",
                                                            { admin: entry.adminName ?? "—" }
                                                        )}
                                                        {entry.reason && ` · ${entry.reason}`}
                                                    </span>
                                                    <span className="text-xs opacity-70">{dateTimeFormat.format(new Date(entry.createdAt))}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {isBlockOpen && (
                <BlockDialog
                    teacher={teacher}
                    onClose={() => setIsBlockOpen(false)}
                    onDone={(result) => {
                        setDetail((current) => (current ? { ...current, teacher: result.teacher, blocks: result.blocks } : current));
                        setNotice(t(result.teacher.blockedAt ? "blockDone" : "unblockDone", { name: teacher.name }));
                        setIsBlockOpen(false);
                    }}
                />
            )}

            {isResetOpen && (
                <ResetPasswordDialog
                    teacher={teacher}
                    onReset={(result) =>
                        setDetail((current) =>
                            current ? { ...current, teacher: result.teacher, passwordResets: result.passwordResets } : current
                        )
                    }
                    onClose={(wasReset) => {
                        setIsResetOpen(false);
                        if (wasReset) setNotice(t("resetDone", { name: teacher.name }));
                    }}
                />
            )}

            {isGiftOpen && (
                <GiftDialog
                    teacher={teacher}
                    onClose={() => setIsGiftOpen(false)}
                    onDone={(overview, days) => {
                        const updated = overview.teachers.find((item) => item.id === teacher.id);
                        setDetail((current) =>
                            current && updated
                                ? {
                                      ...current,
                                      teacher: updated,
                                      grants: overview.grants.filter((grant) => grant.teacherId === teacher.id),
                                  }
                                : current
                        );
                        setNotice(tAdmin("giftDone", { days: numberFormat.format(days), name: teacher.name }));
                        setIsGiftOpen(false);
                    }}
                />
            )}
        </div>
    );
}

type Teacher = AdminTeacherDetail["teacher"];

/** Asks before blocking (with an optional reason) or unblocking a teacher. */
function BlockDialog({
    teacher,
    onClose,
    onDone,
}: {
    teacher: Teacher;
    onClose: () => void;
    onDone: (result: { teacher: Teacher; blocks: AccountBlock[] }) => void;
}) {
    const t = useTranslations("AdminTeacher");
    const tAdmin = useTranslations("Admin");
    const tErrors = useTranslations("Errors");
    const blocking = teacher.blockedAt === null;
    const [reason, setReason] = useState("");
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsBusy(true);
        setError(null);
        try {
            onDone(await setTeacherBlocked(teacher.id, blocking, reason.trim()));
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
            setIsBusy(false);
        }
    }

    const title = t(blocking ? "blockTitle" : "unblockTitle", { name: teacher.name });

    return (
        <div
            className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
            onClick={onClose}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onSubmit={submit}
                onClick={(event) => event.stopPropagation()}
                className="anim-pop my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-2 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                        {blocking ? <Ban size={19} className="text-red-700" /> : <Unlock size={19} className="text-emerald-600" />}
                        {title}
                    </h2>
                    <button type="button" onClick={onClose} aria-label={tAdmin("cancel")} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                        <X size={18} />
                    </button>
                </div>
                <p className="mb-5 text-sm leading-7 text-slate-600">
                    {t(blocking ? "blockHint" : "unblockHint", { name: teacher.name })}
                </p>

                {blocking && (
                    <>
                        <label htmlFor="block-reason" className="mb-2 block text-sm font-medium text-navy">
                            {t("blockReason")}
                        </label>
                        <input
                            id="block-reason"
                            value={reason}
                            maxLength={200}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder={t("blockReasonPlaceholder")}
                            className="form-select"
                        />
                    </>
                )}

                {error && (
                    <p role="alert" className="anim-pop mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                        <AlertTriangle size={16} />
                        {error}
                    </p>
                )}

                <div className="mt-6 flex gap-3">
                    <button
                        type="submit"
                        disabled={isBusy}
                        className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-40 ${
                            blocking ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                    >
                        {t(blocking ? "blockSubmit" : "unblockSubmit")}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        {tAdmin("cancel")}
                    </button>
                </div>
            </form>
        </div>
    );
}

/**
 * Makes a temporary password for the teacher and shows it once, to read out
 * or send to them.
 */
function ResetPasswordDialog({
    teacher,
    onReset,
    onClose,
}: {
    teacher: Teacher;
    onReset: (result: { teacher: Teacher; passwordResets: AdminTeacherDetail["passwordResets"] }) => void;
    onClose: (wasReset: boolean) => void;
}) {
    const t = useTranslations("AdminTeacher");
    const tAdmin = useTranslations("Admin");
    const tErrors = useTranslations("Errors");
    const [password, setPassword] = useState<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const close = () => onClose(password !== null);

    useEffect(() => {
        // Escape only before the password is made, so it can't be closed by accident
        if (password) return;
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose, password]);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (password) {
            close();
            return;
        }
        setIsBusy(true);
        setError(null);
        try {
            const result = await resetTeacherPassword(teacher.id);
            setPassword(result.password);
            onReset(result);
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
        } finally {
            setIsBusy(false);
        }
    }

    async function copy() {
        if (!password) return;
        try {
            await navigator.clipboard.writeText(password);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        } catch {
            // Copying isn't allowed here; the password is still on screen to type
        }
    }

    const title = t(password ? "resetDoneTitle" : "resetTitle", { name: teacher.name });

    return (
        <div
            className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
            onClick={() => !password && onClose(false)}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onSubmit={submit}
                onClick={(event) => event.stopPropagation()}
                className="anim-pop my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-2 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                        <KeyRound size={19} className="text-amber-600" />
                        {title}
                    </h2>
                    {!password && (
                        <button
                            type="button"
                            onClick={() => onClose(false)}
                            aria-label={tAdmin("cancel")}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                {password ? (
                    <>
                        <p className="mb-4 text-sm leading-7 text-slate-600">{t("resetDoneHint")}</p>
                        <div className="anim-pop flex items-center gap-2 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-3">
                            <code dir="ltr" className="flex-1 select-all text-center font-mono text-2xl font-bold tracking-[0.2em] text-navy">
                                {password}
                            </code>
                            <button
                                type="button"
                                onClick={copy}
                                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-navy shadow-sm hover:bg-slate-50"
                            >
                                {isCopied ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Copy size={14} />}
                                {isCopied ? t("copied") : t("copy")}
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="mb-4 text-sm leading-7 text-slate-600">{t("resetHint", { name: teacher.name })}</p>
                        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900">
                            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                            <span>
                                {t("resetWarning")}{" "}
                                <span dir="ltr" className="font-semibold">
                                    {teacher.phone}
                                </span>
                            </span>
                        </p>
                    </>
                )}

                {error && (
                    <p role="alert" className="anim-pop mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                        <AlertTriangle size={16} />
                        {error}
                    </p>
                )}

                <div className="mt-6 flex gap-3">
                    <button
                        type="submit"
                        disabled={isBusy}
                        className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                    >
                        {password ? t("resetClose") : t("resetSubmit")}
                    </button>
                    {!password && (
                        <button
                            type="button"
                            onClick={() => onClose(false)}
                            className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                        >
                            {tAdmin("cancel")}
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}

function BackLink({ label }: { label: string }) {
    return (
        <Link href="/admin" className="group inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-navy">
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 ltr:rotate-180 ltr:group-hover:-translate-x-1" />
            {label}
        </Link>
    );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "green" | "amber" | "gray" }) {
    const className =
        tone === "green"
            ? "bg-emerald-50 text-emerald-700"
            : tone === "amber"
              ? "bg-amber-50 text-amber-800"
              : tone === "gray"
                ? "bg-slate-100 text-slate-500"
                : "bg-soft text-navy";
    return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
    return (
        <div className="flex gap-3">
            <dt className="w-24 shrink-0 text-xs text-slate-400">{label}</dt>
            <dd className="min-w-0 flex-1 text-slate-700">{children}</dd>
        </div>
    );
}

function Empty({ text }: { text: string }) {
    return <p className="p-8 text-center text-sm text-slate-500">{text}</p>;
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-mist text-xs text-slate-500">
                    <tr>
                        {head.map((cell, index) => (
                            <th key={index} className="px-4 py-3 text-start font-medium">
                                {cell}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="anim-stagger divide-y divide-line">{children}</tbody>
            </table>
        </div>
    );
}
