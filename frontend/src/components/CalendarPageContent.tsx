"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Video, CheckCircle2 } from "lucide-react";
import { useDigits } from "@/lib/digits";
import { useAppData, useToday } from "@/lib/useAppData";
import { getSessionsForDate, isSessionCompleted, type Session } from "@/lib/storage";
import SessionDetailsModal from "./SessionDetailsModal";

function getStartOfWeek(date: Date, weekStartsOn: number) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    result.setDate(result.getDate() - ((result.getDay() - weekStartsOn + 7) % 7));
    return result;
}

function isSameDay(first: Date, second: Date) {
    return first.toDateString() === second.toDateString();
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export default function CalendarPageContent() {
    const t = useTranslations("CalendarPage");
    const tSchedule = useTranslations("Schedule");
    const locale = useLocale();
    const isPersian = locale === "fa";
    const digits = useDigits();
    const weekStartsOn = isPersian ? 6 : 0;

    const { students, classes, isLoaded, version } = useAppData();
    // Known only in the browser; the page itself is built ahead of time.
    const today = useToday();
    const [weekOffset, setWeekOffset] = useState(0);
    const [openSession, setOpenSession] = useState<Session | null>(null);

    const weekDates = useMemo(() => {
        if (!today) return [];

        const start = getStartOfWeek(today, weekStartsOn);
        start.setDate(start.getDate() + weekOffset * 7);

        return Array.from({ length: 7 }, (_, index) => {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            return date;
        });
    }, [today, weekOffset, weekStartsOn]);

    const sessionsByDay = useMemo(
        () =>
            weekDates.map((date) =>
                getSessionsForDate(classes, date).map((session) => ({
                    session,
                    completed: isSessionCompleted(session),
                }))
            ),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [weekDates, classes, version]
    );

    const activeClasses = classes.filter((item) => item.status === "active");
    const totalSessions = activeClasses.reduce((total, item) => total + item.schedule.length, 0);

    const calendarLocale = isPersian ? "fa-IR-u-ca-persian" : "en-US";
    const dateFormatter = new Intl.DateTimeFormat(calendarLocale, { day: "numeric", month: "short" });
    const weekTitle = weekDates.length
        ? new Intl.DateTimeFormat(calendarLocale, { month: "long", year: "numeric" }).format(weekDates[0])
        : "";

    const studentName = (id: number) => students.find((student) => student.id === id)?.name;

    return (
        <div className="space-y-7">
            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                    <p className="mt-2 text-base text-slate-500">{t("subtitle")}</p>
                </div>

                <button
                    type="button"
                    onClick={() => setWeekOffset(0)}
                    className="rounded-xl border border-line bg-white px-4 py-3 text-sm font-medium text-navy transition hover:bg-slate-50"
                >
                    {t("today")}
                </button>
            </div>

            {/* Summary */}
            <div className="flex flex-wrap gap-2">
                <SummaryCard icon={<CalendarDays size={14} />} title={t("activeClasses")} value={activeClasses.length.toLocaleString(isPersian ? "fa-IR" : "en-US")} />
                <SummaryCard icon={<Clock3 size={14} />} title={t("weeklySessions")} value={totalSessions.toLocaleString(isPersian ? "fa-IR" : "en-US")} />
            </div>

            {/* Calendar */}
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex items-center justify-between gap-4 border-b border-line p-5">
                    <button
                        type="button"
                        onClick={() => setWeekOffset((prev) => prev - 1)}
                        aria-label={t("previousWeek")}
                        className="flex items-center gap-1 rounded-lg border border-line px-3 py-2.5 text-sm text-navy hover:bg-slate-50"
                    >
                        <ChevronLeft size={18} className="rtl:rotate-180" />
                        <span className="hidden sm:inline">{t("previousWeek")}</span>
                    </button>

                    <h2 className="text-lg font-bold text-navy">{weekTitle}</h2>

                    <button
                        type="button"
                        onClick={() => setWeekOffset((prev) => prev + 1)}
                        aria-label={t("nextWeek")}
                        className="flex items-center gap-1 rounded-lg border border-line px-3 py-2.5 text-sm text-navy hover:bg-slate-50"
                    >
                        <span className="hidden sm:inline">{t("nextWeek")}</span>
                        <ChevronRight size={18} className="rtl:rotate-180" />
                    </button>
                </div>

                {!isLoaded || !today ? (
                    <div className="p-16 text-center text-base text-slate-400">{t("loading")}</div>
                ) : (
                    // Days stack on phones and become 7 columns on large screens.
                    <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-7 lg:divide-x lg:divide-y-0 lg:rtl:divide-x-reverse">
                        {weekDates.map((date, index) => {
                            const dayKey = DAY_NAMES[date.getDay()];
                            const isToday = isSameDay(date, today);
                            const daySessions = sessionsByDay[index];

                            return (
                                <div key={dayKey} className="bg-white lg:min-h-[390px]">
                                    <div
                                        className={`flex items-center justify-between border-b border-line p-3 lg:block lg:text-center ${isToday ? "bg-emerald-50" : "bg-mist"}`}
                                    >
                                        <p className={`text-sm font-semibold ${isToday ? "text-mint-dark" : "text-slate-600"}`}>
                                            {t(`weekdays.${dayKey}`)}
                                        </p>
                                        <p className={`text-base font-bold lg:mt-1 ${isToday ? "text-mint-dark" : "text-slate-700"}`}>
                                            {dateFormatter.format(date)}
                                        </p>
                                    </div>

                                    <div className="anim-stagger space-y-2 p-2">
                                        {daySessions.length > 0 ? (
                                            daySessions.map(({ session, completed }) => {
                                                const item = classes.find((c) => c.id === session.classId);
                                                if (!item) return null;

                                                return (
                                                    <button
                                                        key={session.key}
                                                        type="button"
                                                        onClick={() => setOpenSession(session)}
                                                        className={`w-full rounded-xl border p-3 text-start transition hover:border-navy ${completed ? "border-emerald-200 bg-emerald-50/60" : "border-edge bg-mist hover:bg-soft"}`}
                                                    >
                                                        <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-navy">
                                                            {completed ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Clock3 size={14} />}
                                                            <span dir="ltr">{digits(`${session.start} – ${session.end}`)}</span>
                                                        </div>

                                                        <p className="text-sm font-bold leading-6 text-navy">{item.name}</p>
                                                        <p className="mt-0.5 text-xs text-slate-600">
                                                            {item.studentIds.map(studentName).filter(Boolean).join("، ")}
                                                        </p>

                                                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                                                            <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-navy">{item.level}</span>
                                                            <span className="flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-slate-600">
                                                                {item.location === "online" ? <Video size={11} /> : <MapPin size={11} />}
                                                                {tSchedule(item.location)}
                                                            </span>
                                                        </div>
                                                    </button>
                                                );
                                            })
                                        ) : (
                                            <p className="py-3 text-center text-sm text-slate-300 lg:py-8">—</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {isLoaded && activeClasses.length === 0 && (
                    <div className="border-t border-line px-5 py-8 text-center">
                        <CalendarDays size={32} className="mx-auto mb-3 text-slate-300" />
                        <p className="font-semibold text-navy">{t("noClasses")}</p>
                        <p className="mt-2 text-sm text-slate-500">{t("noClassesDescription")}</p>
                    </div>
                )}
            </div>

            {openSession && (
                <SessionDetailsModal key={openSession.key} session={openSession} onClose={() => setOpenSession(null)} />
            )}
        </div>
    );
}

function SummaryCard({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
    return (
        <div className="flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pe-3.5 ps-2 text-xs text-slate-600">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-soft text-navy">{icon}</span>
            <span className="font-bold text-navy">{value}</span>
            {title}
        </div>
    );
}
