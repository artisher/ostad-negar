"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, CalendarDays, CheckCircle2, CircleAlert, ClipboardCheck, MapPin, Video, ChevronLeft, Undo2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useAppData, useNowMinutes } from "@/lib/useAppData";
import { getSessionsForDate, isSessionCompleted, timeToMinutes, type Session } from "@/lib/storage";
import SessionDetailsModal from "./SessionDetailsModal";
import QuickReport from "./QuickReport";
import { localDigits } from "@/lib/site";

export default function TodaySchedule({
    locale,
    selectedDate,
    today,
    onBackToToday,
}: {
    locale: string;
    selectedDate: Date;
    today: Date;
    onBackToToday: () => void;
}) {
    const t = useTranslations("Schedule");
    const shouldReduceMotion = useReducedMotion();
    const { students, classes, isLoaded, version } = useAppData();
    const [openSession, setOpenSession] = useState<Session | null>(null);

    const [reportSession, setReportSession] = useState<Session | null>(null);

    const isToday = selectedDate.toDateString() === today.toDateString();
    // Only today's and past sessions can be reported
    const canReport = selectedDate <= today;
    const now = useNowMinutes();
    const isPersian = locale === "fa";

    const dateLabel = new Intl.DateTimeFormat(isPersian ? "fa-IR-u-ca-persian" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
    }).format(selectedDate);

    const sessions = useMemo(
        () =>
            isLoaded
                ? getSessionsForDate(classes, selectedDate).map((session) => ({
                    session,
                    completed: isSessionCompleted(session),
                }))
                : [],
        // version changes whenever a lesson or class is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [classes, selectedDate, isLoaded, version]
    );

    const studentName = (id: number) => students.find((student) => student.id === id)?.name;

    return (
        <section className="flex h-full flex-col rounded-2xl border border-line bg-white p-4 sm:p-6">
            {/* Header */}
            <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-navy">
                        {isToday ? t("today") : t("title")}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">{dateLabel}</p>
                </div>

                {isToday ? (
                    <Link
                        href="/classes#new"
                        className="flex shrink-0 items-center gap-1.5 rounded-xl border border-edge px-3 py-2.5 text-sm font-semibold text-navy transition hover:border-navy"
                    >
                        <Plus size={17} />
                        {t("addClass")}
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={onBackToToday}
                        className="flex shrink-0 items-center gap-1.5 rounded-xl bg-navy px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-2"
                    >
                        <Undo2 size={16} />
                        {t("backToToday")}
                    </button>
                )}
            </div>

            {!isLoaded ? (
                <div className="space-y-3" aria-label={t("loading")} role="status">
                    {[0, 1, 2].map((index) => (
                        <div key={index} className="anim-skeleton h-24 rounded-xl" />
                    ))}
                </div>
            ) : sessions.length === 0 ? (
                <div className="flex min-h-40 flex-1 flex-col items-center justify-center rounded-lg bg-mist px-4 text-center">
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-navy shadow-sm">
                        <CalendarDays size={25} />
                    </div>
                    <p className="text-base font-semibold text-navy">{t("empty")}</p>
                    <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">
                        {t("emptyDescription")}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    <AnimatePresence mode="popLayout" initial={false}>
                        {sessions.map(({ session, completed }) => {
                            const item = classes.find((c) => c.id === session.classId);
                            if (!item) return null;

                            const names = item.studentIds
                                .map(studentName)
                                .filter(Boolean)
                                .join("، ");

                            // The class is over, but the teacher has not recorded it yet
                            const needsReport =
                                !completed &&
                                canReport &&
                                (!isToday || (now !== null && timeToMinutes(session.end) <= now));

                            return (
                                <motion.div
                                    key={session.key}
                                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className={`flex w-full rounded-xl border bg-white transition hover:border-navy hover:bg-mist ${needsReport ? "border-amber-300" : "border-edge"} ${!completed && canReport ? "flex-col sm:flex-row sm:items-center sm:gap-2 sm:pe-3" : "items-center gap-2 pe-3"}`}
                                >
                                <button
                                    type="button"
                                    onClick={() => setOpenSession(session)}
                                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-start sm:gap-4 sm:p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-mint"
                                >
                                    {/* Time */}
                                    <div className="min-w-12 text-center sm:min-w-16" dir="ltr">
                                        <p className="text-lg font-bold text-navy">{localDigits(session.start, locale)}</p>
                                        <p className="mt-0.5 text-sm text-slate-500">{localDigits(session.end, locale)}</p>
                                    </div>

                                    <div
                                        className={`w-1 self-stretch rounded-full ${completed ? "bg-emerald-500" : needsReport ? "bg-amber-500" : "bg-navy"}`}
                                    />

                                    {/* Class information */}
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-base font-bold text-navy">{item.name}</h3>
                                        <p className="mt-1 truncate text-sm text-slate-600">{names}</p>

                                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                                            <span className="hidden rounded-md bg-soft px-2 py-1 font-semibold text-navy sm:inline">
                                                {item.level}
                                            </span>
                                            <span className="hidden rounded-md bg-slate-100 px-2 py-1 text-slate-700 sm:inline">
                                                {t(item.type)}
                                            </span>
                                            <span className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                                                {item.location === "online" ? <Video size={12} /> : <MapPin size={12} />}
                                                {t(item.location)}
                                            </span>
                                            <span
                                                className={`flex items-center gap-1 rounded-md px-2 py-1 ${completed ? "bg-emerald-50 text-emerald-700" : needsReport ? "bg-amber-100 font-semibold text-amber-900" : "bg-blue-50 text-blue-700"}`}
                                            >
                                                {completed && <CheckCircle2 size={12} className="anim-check" />}
                                                {needsReport && <CircleAlert size={12} />}
                                                {completed ? t("completed") : needsReport ? t("needsReport") : t("upcoming")}
                                            </span>
                                        </div>
                                    </div>

                                </button>

                                {!completed && canReport ? (
                                    <button
                                        type="button"
                                        onClick={() => setReportSession(session)}
                                        className={`mx-3 mb-3 flex shrink-0 items-center justify-center gap-2 rounded-xl bg-mint px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-mint-2 hover:shadow-md active:scale-95 sm:m-0 ${needsReport ? "anim-glow" : ""}`}
                                    >
                                        <ClipboardCheck size={18} />
                                        {t("finished")}
                                    </button>
                                ) : (
                                    <ChevronLeft size={20} className="shrink-0 text-slate-400 ltr:rotate-180" />
                                )}
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>
            )}

            {reportSession && (
                <QuickReport key={reportSession.key} session={reportSession} onClose={() => setReportSession(null)} />
            )}

            {openSession && (
                <SessionDetailsModal key={openSession.key} session={openSession} onClose={() => setOpenSession(null)} />
            )}
        </section>
    );
}
