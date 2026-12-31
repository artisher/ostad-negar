"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Check, ChevronDown, ClipboardCheck, Clock3, ExternalLink, Info, Sparkles } from "lucide-react";
import {
    DAY_KEYS,
    getSessionsForDate,
    getUnreportedSessions,
    isSessionCancelled,
    isSessionCompleted,
    loadSkippedSessions,
    parseLocalDate,
    previousLessonOf,
    setSessionCancelled,
    showSuccess,
    timeToMinutes,
    toExternalUrl,
    type Session,
} from "@/lib/storage";
import { useAppData, useNowMinutes } from "@/lib/useAppData";
import { localDigits } from "@/lib/site";
import QuickReport from "./QuickReport";
import SessionDetailsModal from "./SessionDetailsModal";

/**
 * The first thing on the dashboard: the class that is on now or comes next,
 * with the buttons a teacher needs at that moment.
 */
export function NextClassCard({ today }: { today: Date }) {
    const t = useTranslations("Next");
    const locale = useLocale();
    const now = useNowMinutes();
    const { classes, students, version } = useAppData();
    const [details, setDetails] = useState<Session | null>(null);
    const [report, setReport] = useState<Session | null>(null);

    const next = useMemo(() => {
        if (now === null) return null;
        // Today: the first session that is not over (or is over but has no report yet)
        // Cancelled sessions are passed over
        const todays = getSessionsForDate(classes, today).filter((session) => !isSessionCancelled(session));
        const open = todays.find((session) => timeToMinutes(session.end) > now);
        if (open) return { session: open, day: 0 };

        // Otherwise the first class of the coming week
        for (let ahead = 1; ahead <= 7; ahead += 1) {
            const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead);
            const first = getSessionsForDate(classes, date).find((session) => !isSessionCancelled(session));
            if (first) return { session: first, day: ahead };
        }
        return null;
        // version changes whenever a lesson is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classes, today, now, version]);

    if (now === null || !next) return null;

    const { session, day } = next;
    const item = classes.find((c) => c.id === session.classId);
    if (!item) return null;

    const started = day === 0 && timeToMinutes(session.start) <= now;
    const done = isSessionCompleted(session);
    const lastNote = previousLessonOf(session.classId, session.date)?.topic;
    const minutesLeft = timeToMinutes(session.start) - now;
    const names = item.studentIds
        .map((id) => students.find((student) => student.id === id)?.name)
        .filter(Boolean)
        .join("، ");

    let when: string;
    if (day === 0) {
        if (started) when = t("now");
        else if (minutesLeft < 60) when = t("inMinutes", { count: minutesLeft });
        else when = t("inHours", { hours: Math.floor(minutesLeft / 60), minutes: minutesLeft % 60 });
    } else if (day === 1) {
        when = t("tomorrow");
    } else {
        when = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", { weekday: "long" }).format(
            parseLocalDate(session.date)
        );
    }

    return (
        <section className="keep-colors anim-rise relative overflow-hidden rounded-2xl bg-navy ring-1 ring-white/10 p-5 text-white shadow-lg shadow-navy/15 sm:p-6">
            <div className="anim-blob pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-mint/25 blur-2xl" />
            <div
                className="anim-blob pointer-events-none absolute -bottom-16 start-1/3 h-36 w-36 rounded-full bg-blue-400/15 blur-2xl"
                style={{ animationDelay: "-7s" }}
            />

            <p className="relative flex items-center gap-2 text-sm text-white/70">
                {started ? (
                    <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-mint" />
                    </span>
                ) : (
                    <Clock3 size={15} />
                )}
                {started ? t("onNow") : t("nextClass")} · <span className="font-semibold text-white">{when}</span>
            </p>

            <div className="relative mt-3 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h2 className="text-2xl font-bold">{item.name}</h2>
                    <p className="mt-1 text-sm text-white/70">
                        <span dir="ltr">{localDigits(`${session.start} – ${session.end}`, locale)}</span>
                        {names && <> · {names}</>}
                    </p>
                    {lastNote && (
                        <p className="mt-2 line-clamp-2 max-w-xl text-sm leading-6 text-white/80">
                            <span className="font-semibold text-[#7FF0C4]">{t("lastTime")}:</span> {lastNote}
                        </p>
                    )}
                </div>

                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    {item.location === "online" && item.meetingLink && (
                        <a
                            href={toExternalUrl(item.meetingLink)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20 sm:flex-none"
                        >
                            <ExternalLink size={17} />
                            {t("join")}
                        </a>
                    )}
                    <button
                        type="button"
                        onClick={() => setDetails(session)}
                        className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/20 sm:flex-none"
                    >
                        <Info size={17} />
                        {t("details")}
                    </button>
                    {started && !done && (
                        <button
                            type="button"
                            onClick={() => setReport(session)}
                            className="anim-glow flex w-full items-center justify-center gap-2 sm:w-auto rounded-xl bg-mint px-5 py-3 text-sm font-bold text-on-mint hover:bg-mint-2"
                        >
                            <ClipboardCheck size={18} />
                            {t("finished")}
                        </button>
                    )}
                    {started && done && (
                        <span className="anim-pop flex items-center gap-2 rounded-xl bg-mint/20 px-4 py-3 text-sm font-semibold text-[#7FF0C4]">
                            <Check size={17} className="anim-check" />
                            {t("reported")}
                        </span>
                    )}
                </div>
            </div>

            {details && <SessionDetailsModal key={details.key} session={details} onClose={() => setDetails(null)} />}
            {report && <QuickReport key={report.key} session={report} onClose={() => setReport(null)} />}
        </section>
    );
}

/** Shown when nothing is scheduled at all: a friendly nudge instead of an empty card. */
export function NoClassesYet() {
    const t = useTranslations("Next");
    return (
        <section className="anim-rise flex items-center gap-3 rounded-2xl border border-dashed border-edge bg-white p-5 text-sm text-slate-600">
            <Sparkles size={20} className="shrink-0 text-mint" />
            {t("nothingThisWeek")}
        </section>
    );
}

/**
 * A reminder of past sessions (last two weeks) with no report, each with
 * "✓ held" (opens the quick form) and "not held" (hides it).
 */
export function UnreportedSessions({ today }: { today: Date }) {
    const t = useTranslations("Next");
    const locale = useLocale();
    const { classes, version } = useAppData();
    const [skipped] = useState(loadSkippedSessions);
    const [open, setOpen] = useState(false);
    const [report, setReport] = useState<Session | null>(null);

    const sessions = useMemo(
        () => getUnreportedSessions(classes, today, skipped),
        // version changes whenever a lesson is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [classes, today, skipped, version]
    );

    if (sessions.length === 0) return null;

    const dayFormat = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });

    return (
        <section className="anim-rise overflow-hidden rounded-2xl border border-amber-200 bg-amber-50">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 p-4 text-start"
            >
                <AlertCircle size={20} className="shrink-0 text-amber-600" />
                <span className="flex-1 text-sm font-semibold text-amber-900">
                    {t("unreported", { count: sessions.length })}
                </span>
                <ChevronDown size={18} className={`text-amber-700 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <ul className="anim-fade divide-y divide-amber-200/70 border-t border-amber-200 bg-white/60">
                    {sessions.map((session) => {
                        const item = classes.find((c) => c.id === session.classId);
                        if (!item) return null;
                        return (
                            <li key={session.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-navy">{item.name}</p>
                                    <p className="text-xs text-slate-500">
                                        {dayFormat.format(parseLocalDate(session.date))} ·{" "}
                                        <span dir="ltr">{localDigits(session.start, locale)}</span>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (await setSessionCancelled(session, true)) showSuccess("sessionCancelled");
                                    }}
                                    className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                                >
                                    {t("notHeld")}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setReport(session)}
                                    className="flex items-center gap-1.5 rounded-lg bg-mint px-3 py-2 text-xs font-bold text-on-mint hover:bg-mint-2"
                                >
                                    <Check size={15} />
                                    {t("held")}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {report && <QuickReport key={report.key} session={report} onClose={() => setReport(null)} />}
        </section>
    );
}

/** True when any active class meets on some day of the week. */
export function hasAnySchedule(classes: { status: string; schedule: { day: string }[] }[]) {
    return classes.some((item) => item.status === "active" && item.schedule.some((s) => DAY_KEYS.includes(s.day)));
}
