"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Phone, Mail, BookOpen, MapPin, Video, ExternalLink, UserRound, NotebookPen, Pin, Wallet } from "lucide-react";
import { Link } from "@/i18n/navigation";
import LevelBadge from "./LevelBadge";
import { useLanguageName } from "./LanguageField";
import { useDigits } from "@/lib/digits";
import { useAppData } from "@/lib/useAppData";
import { loadLessons, parseLocalDate, toExternalUrl } from "@/lib/storage";

export default function StudentProfile({ studentId }: { studentId: string }) {
    const t = useTranslations("StudentProfile");
    const languageName = useLanguageName();
    const digits = useDigits();
    const locale = useLocale();
    const isPersian = locale === "fa";
    const { students, classes, notes, isLoaded, version } = useAppData();

    const student = students.find((item) => String(item.id) === studentId);
    const studentClasses = classes.filter((item) => student && item.studentIds.includes(student.id));

    const lessons = useMemo(
        () =>
            studentClasses
                .flatMap((item) => loadLessons(item.id).map((lesson) => ({ lesson, className: item.name })))
                .sort((a, b) => b.lesson.date.localeCompare(a.lesson.date))
                .slice(0, 10),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [classes, student?.id, version]
    );

    const studentNotes = notes
        .filter((note) => student && note.studentId === student.id)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

    const formatDate = (value: string) =>
        new Intl.DateTimeFormat(isPersian ? "fa-IR-u-ca-persian" : "en-US", {
            day: "numeric",
            month: "long",
            year: "numeric",
        }).format(parseLocalDate(value));

    if (!isLoaded) {
        return <div className="p-16 text-center text-slate-400">…</div>;
    }

    if (!student) {
        return (
            <div className="rounded-2xl border border-line bg-white px-5 py-16 text-center">
                <UserRound className="mx-auto mb-3 text-slate-300" size={36} />
                <p className="text-lg font-semibold text-navy">{t("notFound")}</p>
                <BackLink label={t("backToStudents")} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <BackLink label={t("backToStudents")} />

            {/* Contact card */}
            <section className="rounded-2xl border border-line bg-white p-6">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-soft text-2xl font-bold text-navy">
                        {student.name.charAt(0)}
                    </div>
                    <div className="flex-1">
                        <h1 className="text-2xl font-bold text-navy">{student.name}</h1>
                        <p className="mt-1 flex items-center gap-2 text-base text-slate-500">
                            {languageName(student.language)} <LevelBadge level={student.level} />
                        </p>
                    </div>
                    <span
                        className={`rounded-full px-3 py-1.5 text-sm font-medium ${student.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                    >
                        {t(student.status)}
                    </span>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ContactButton
                        icon={<Phone size={19} />}
                        label={t("phone")}
                        value={digits(student.phone)}
                        href={student.phone ? `tel:${student.phone.replace(/\s/g, "")}` : undefined}
                    />
                    <ContactButton
                        icon={<Mail size={19} />}
                        label={t("email")}
                        value={student.email}
                        href={student.email ? `mailto:${student.email}` : undefined}
                    />
                    {student.sessionFee !== null && (
                        <ContactButton
                            icon={<Wallet size={19} />}
                            label={t("sessionFee")}
                            value={t("feeAmount", {
                                amount: new Intl.NumberFormat(isPersian ? "fa-IR" : "en-US").format(student.sessionFee),
                            })}
                            valueDir="auto"
                        />
                    )}
                </div>
            </section>

            {/* Classes */}
            <section className="rounded-2xl border border-line bg-white p-6">
                <h2 className="mb-4 text-lg font-bold text-navy">{t("classInformation")}</h2>

                {studentClasses.length === 0 ? (
                    <p className="text-base text-slate-500">{t("noClass")}</p>
                ) : (
                    <div className="space-y-3">
                        {studentClasses.map((item) => (
                            <div key={item.id} className="rounded-xl border border-line p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-base font-bold text-navy">{item.name}</p>
                                    <span className="text-sm text-slate-500">
                                        {t(item.type)} · {item.level}
                                    </span>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                                    {item.schedule.length === 0 ? (
                                        <span className="text-slate-400">{t("noSchedule")}</span>
                                    ) : (
                                        item.schedule.map((session, index) => (
                                            <span key={index} className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                                                {t(`weekdays.${session.day}`)} <span dir="ltr">{digits(`${session.start}–${session.end}`)}</span>
                                            </span>
                                        ))
                                    )}
                                </div>

                                <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                                    {item.book && (
                                        <p className="flex items-center gap-2">
                                            <BookOpen size={15} />
                                            {item.book}
                                            {item.lastPage && ` — ${t("untilPage", { page: digits(item.lastPage) })}`}
                                        </p>
                                    )}
                                    {item.location === "online" ? (
                                        item.meetingLink ? (
                                            <a
                                                href={toExternalUrl(item.meetingLink)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="-my-1 flex items-center gap-2 py-2 font-semibold text-mint-dark hover:underline"
                                            >
                                                <Video size={15} />
                                                {t("joinClass")}
                                                <ExternalLink size={13} />
                                            </a>
                                        ) : (
                                            <p className="flex items-center gap-2"><Video size={15} />{t("online")}</p>
                                        )
                                    ) : (
                                        <p className="flex items-center gap-2">
                                            <MapPin size={15} />
                                            {item.address || t("inPerson")}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Lessons */}
            <section className="rounded-2xl border border-line bg-white p-6">
                <h2 className="mb-4 text-lg font-bold text-navy">{t("learningRecords")}</h2>

                {lessons.length === 0 ? (
                    <p className="text-base text-slate-500">{t("noLessons")}</p>
                ) : (
                    <div className="anim-stagger space-y-3">
                        {lessons.map(({ lesson, className }) => (
                            <div key={`${lesson.classId}-${lesson.id}`} className="rounded-xl border border-line p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
                                    <span className="font-semibold text-navy">{formatDate(lesson.date)}</span>
                                    <span>{className}</span>
                                </div>
                                {lesson.topic && (
                                    <p className="mt-2 whitespace-pre-line text-base leading-7 text-navy">{lesson.topic}</p>
                                )}
                                {lesson.lastPage && (
                                    <p className="mt-1 text-sm text-slate-600">{t("untilPage", { page: digits(lesson.lastPage) })}</p>
                                )}
                                {lesson.homework && (
                                    <div
                                        className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${lesson.homeworkStatus === "completed" ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
                                    >
                                        <span>
                                            {t("homework")}: {lesson.homework}
                                        </span>
                                        <span className="text-xs font-semibold">
                                            {lesson.homeworkStatus === "completed"
                                                ? t("homeworkCompleted")
                                                : t("homeworkPending")}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Notes */}
            <section className="rounded-2xl border border-line bg-white p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-navy">{t("notes")}</h2>
                    <Link href="/notes" aria-label={t("notes")} title={t("notes")} className="rounded-lg p-2 text-mint-dark hover:bg-slate-100">
                        <NotebookPen size={17} className="inline" />
                    </Link>
                </div>

                {studentNotes.length === 0 ? (
                    <p className="text-base text-slate-500">{t("notesEmpty")}</p>
                ) : (
                    <div className="anim-stagger space-y-3">
                        {studentNotes.map((note) => (
                            <div key={note.id} className="rounded-xl border border-line p-4">
                                <p className="flex items-center gap-2 font-semibold text-navy">
                                    {note.pinned && <Pin size={14} className="text-amber-600" />}
                                    {note.title}
                                </p>
                                {note.body && (
                                    <p className="mt-1 whitespace-pre-line text-sm leading-7 text-slate-600">{note.body}</p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

function BackLink({ label }: { label: string }) {
    return (
        <Link
            href="/students"
            className="mt-4 inline-flex items-center gap-2 rounded-xl px-1 py-2 text-base font-medium text-navy hover:underline"
        >
            <ArrowRight size={18} className="ltr:rotate-180" />
            {label}
        </Link>
    );
}

function ContactButton({
    icon,
    label,
    value,
    href,
    valueDir = "ltr",
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    href?: string;
    valueDir?: "ltr" | "auto";
}) {
    const content = (
        <>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft text-navy">{icon}</span>
            <span>
                <span className="block text-sm text-slate-500">{label}</span>
                <span dir={valueDir} className="block text-base font-semibold text-navy">{value || "—"}</span>
            </span>
        </>
    );

    return href ? (
        <a href={href} className="flex items-center gap-3 rounded-xl border border-line p-3 transition hover:border-navy">
            {content}
        </a>
    ) : (
        <div className="flex items-center gap-3 rounded-xl border border-line p-3">{content}</div>
    );
}
