"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Video, CheckCircle2, CalendarX2, MoonStar, Sun, CloudSun, Maximize2, Minimize2 } from "lucide-react";
import { useDigits } from "@/lib/digits";
import { useAppData, useToday } from "@/lib/useAppData";
import { monthTitle } from "@/lib/monthTitle";
import { getSessionsForDate, isSessionCancelled, isSessionCompleted, timeToMinutes, type Session, type TeachingClass } from "@/lib/storage";
import { dayPartOf } from "@/lib/dayPart";
import { DAY_ROWS, freeGaps, minutesToTime, rowOf } from "@/lib/freeTime";
import { setCalendarSize, useCalendarSize } from "@/lib/calendarSize";
import Segmented from "./Segmented";
import SkyArt from "./SkyArt";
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

const ROW_ICONS = { morning: Sun, afternoon: CloudSun, evening: MoonStar };

type DaySession = { session: Session; completed: boolean; cancelled: boolean };

/** Full hours without ":00", so the line stays short */
const shortTime = (minutes: number) => (minutes % 60 === 0 ? String(minutes / 60) : minutesToTime(minutes));

/** Phones show about three days at a time: slides the calendar sideways until today is the first one. */
function slideToToday(today: HTMLElement | null) {
    const scroller = today?.closest("[data-week-scroller]");
    if (!today || !scroller) return;
    const day = today.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    const isRtl = getComputedStyle(scroller).direction === "rtl";
    scroller.scrollLeft += isRtl ? day.right - view.right : day.left - view.left;
}

export default function CalendarPageContent() {
    const t = useTranslations("CalendarPage");
    const locale = useLocale();
    const isPersian = locale === "fa";
    const digits = useDigits();
    const weekStartsOn = isPersian ? 6 : 0;
    const size = useCalendarSize();

    const { students, classes, isLoaded, version } = useAppData();
    // Known only in the browser; the page itself is built ahead of time.
    const today = useToday();
    const [weekOffset, setWeekOffset] = useState(0);
    const [openSession, setOpenSession] = useState<Session | null>(null);

    const todayRef = useRef<HTMLDivElement>(null);

    // Opening the page (or coming back to this week) brings today into view
    const showsToday = isLoaded && today !== null && weekOffset === 0;
    useEffect(() => {
        if (showsToday) slideToToday(todayRef.current);
    }, [showsToday]);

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
                    cancelled: isSessionCancelled(session),
                }))
            ),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [weekDates, classes, version]
    );

    const activeClasses = classes.filter((item) => item.status === "active");
    const totalSessions = activeClasses.reduce((total, item) => total + item.schedule.length, 0);

    const calendarLocale = isPersian ? "fa-IR-u-ca-persian" : "en-US";
    const dateFormatter = new Intl.DateTimeFormat(calendarLocale, { day: "numeric", month: "short" });
    const todayLabel = today
        ? new Intl.DateTimeFormat(calendarLocale, { weekday: "long", day: "numeric", month: "long" }).format(today)
        : "";
    const weekTitle = weekDates.length
        ? monthTitle(weekDates[0], calendarLocale)
        : "";

    const studentName = (id: number) => students.find((student) => student.id === id)?.name;

    const isTodayDate = (date: Date) => today !== null && isSameDay(date, today);

    const dayHead = (date: Date) => {
        const isToday = isTodayDate(date);
        return (
            <div
                aria-current={isToday ? "date" : undefined}
                className={`border-b border-line px-1 py-3 text-center ${isToday ? "keep-colors bg-[#087F5B]" : "bg-mist"}`}
            >
                <p className={`flex items-center justify-center gap-1.5 text-sm font-semibold ${isToday ? "text-white" : "text-navy"}`}>
                    {t(`weekdays.${DAY_NAMES[date.getDay()]}`)}
                    {isToday && (
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#087F5B] max-xl:hidden">
                            {t("todayBadge")}
                        </span>
                    )}
                </p>
                <p className={`mt-1 text-base font-bold ${isToday ? "text-white" : "text-navy"}`}>
                    {dateFormatter.format(date)}
                </p>
            </div>
        );
    };

    const classCard = (entry: DaySession) => {
        const item = classes.find((c) => c.id === entry.session.classId);
        if (!item) return null;
        return (
            <ClassCard
                key={entry.session.key}
                {...entry}
                item={item}
                names={item.studentIds.map(studentName).filter(Boolean).join("، ")}
                onOpen={() => setOpenSession(entry.session)}
            />
        );
    };

    /** The classes between two times, with the free time before, between and after them. */
    const timeline = (shown: DaySession[], from: number, to: number, wholeDay: DaySession[]) => {
        const gaps = freeGaps(wholeDay.map(({ session }) => session), from, to);
        if (shown.length === 0 && gaps.length === 1 && gaps[0].from === from && gaps[0].to === to) {
            return (
                <p className="flex min-h-9 flex-1 items-center justify-center rounded-xl border border-dashed border-edge text-xs font-medium text-slate-500">
                    {t("free")}
                </p>
            );
        }

        return [
            ...shown.map((entry) => ({ at: timeToMinutes(entry.session.start), entry, gap: null })),
            ...gaps.map((gap) => ({ at: gap.from, entry: null, gap })),
        ]
            .sort((a, b) => a.at - b.at)
            .map(({ entry, gap }) => {
                if (gap) {
                    return (
                        <p
                            key={`free-${gap.from}`}
                            className="flex flex-wrap items-center justify-center gap-x-1.5 px-1 text-[11px] text-slate-500"
                        >
                            {t("free")}
                            <span className="font-semibold text-mint-dark">
                                {t("range", { from: digits(shortTime(gap.from)), to: digits(shortTime(gap.to)) })}
                            </span>
                        </p>
                    );
                }
                return classCard(entry);
            });
    };

    return (
        <div className="space-y-7">
            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                    <p className="mt-2 flex min-h-6 items-center gap-2 text-base text-slate-600">
                        {todayLabel && (
                            <>
                                <span className="h-2.5 w-2.5 rounded-full bg-mint" />
                                <span>
                                    {t("todayIs")} <strong className="text-navy">{todayLabel}</strong>
                                </span>
                            </>
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                <Segmented
                    label={t("size")}
                    value={size}
                    onChange={setCalendarSize}
                    options={[
                        { value: "compact", label: t("compact"), icon: <Minimize2 size={16} /> },
                        { value: "expanded", label: t("expanded"), icon: <Maximize2 size={16} /> },
                    ]}
                />
                <button
                    type="button"
                    onClick={() => {
                        setWeekOffset(0);
                        slideToToday(todayRef.current);
                    }}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                        weekOffset === 0
                            ? "border-line bg-white text-navy hover:bg-slate-50"
                            : "border-navy bg-navy text-white hover:bg-navy-2"
                    }`}
                >
                    {t("goToToday")}
                </button>
                </div>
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
                    // Seven columns on every screen; on phones they slide sideways
                    <div data-week-scroller className="overflow-x-auto overflow-y-hidden overscroll-x-contain">
                        <div className="grid min-w-[47.25rem] grid-cols-7">
                            {weekDates.map((date) => (
                                <div
                                    key={DAY_NAMES[date.getDay()]}
                                    ref={isTodayDate(date) ? todayRef : undefined}
                                    className="border-s border-line first:border-s-0"
                                >
                                    {dayHead(date)}
                                </div>
                            ))}

                            {size === "compact"
                                ? weekDates.map((date, index) => (
                                      <div
                                          key={DAY_NAMES[date.getDay()]}
                                          className={`anim-stagger flex min-w-0 flex-col gap-2 border-s border-line p-1.5 pb-3 ${isTodayDate(date) ? "bg-mint/10" : ""}`}
                                      >
                                          {sessionsByDay[index].length > 0 ? (
                                              sessionsByDay[index].map(classCard)
                                          ) : (
                                              <p className="py-6 text-center text-sm text-slate-300">—</p>
                                          )}
                                      </div>
                                  ))
                                : // One row per part of the day, so a class always sits at its own
                                  // height and an empty place is free time
                                  DAY_ROWS.map((row) => {
                                      const cells = sessionsByDay.map((day) =>
                                          day.filter(({ session }) => rowOf(session.start) === row.key)
                                      );
                                      const isEmpty = cells.every((cell) => cell.length === 0);
                                      const RowIcon = ROW_ICONS[row.key];

                                      return (
                                          <Fragment key={row.key}>
                                              <div className="col-span-7 border-b border-line bg-mist text-xs text-slate-500">
                                                  {/* The label stays in view while the days slide */}
                                                  <div className="sticky start-0 flex w-fit items-center gap-2 px-4 py-1.5">
                                                      <RowIcon size={14} />
                                                      <span className="font-bold text-navy">{t(`rows.${row.key}`)}</span>
                                                      <span>
                                                          {t("range", { from: digits(row.from / 60), to: digits(row.to / 60) })}
                                                      </span>
                                                      {isEmpty && (
                                                          <span className="font-semibold text-mint-dark">{t("rowFree")}</span>
                                                      )}
                                                  </div>
                                              </div>

                                              {!isEmpty &&
                                                  weekDates.map((date, index) => (
                                                      <div
                                                          key={DAY_NAMES[date.getDay()]}
                                                          className={`anim-stagger flex min-w-0 flex-col gap-1.5 border-b border-s border-line p-1.5 ${isTodayDate(date) ? "bg-mint/10" : ""}`}
                                                      >
                                                          {timeline(cells[index], row.from, row.to, sessionsByDay[index])}
                                                      </div>
                                                  ))}
                                          </Fragment>
                                      );
                                  })}
                        </div>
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

function ClassCard({
    session,
    completed,
    cancelled,
    item,
    names,
    onOpen,
}: DaySession & { item: TeachingClass; names: string; onOpen: () => void }) {
    const tSchedule = useTranslations("Schedule");
    const tCancel = useTranslations("Cancel");
    const digits = useDigits();

    return (
        <button
            type="button"
            onClick={onOpen}
            data-part={cancelled ? undefined : dayPartOf(session.start)}
            className={`class-card w-full px-2.5 py-2 text-start ${cancelled ? "is-cancelled" : "sky-card"}`}
        >
            <div className="mb-0.5 flex items-center justify-between gap-1 text-sm font-bold text-navy">
                <span dir="ltr" className={`leading-tight ${cancelled ? "line-through" : ""}`}>
                    <span className="block text-base">{digits(session.start)}</span>
                    <span className="block text-xs font-medium text-slate-600">{digits(session.end)}</span>
                </span>
                {cancelled ? (
                    <CalendarX2 size={16} className="shrink-0 text-red-700" />
                ) : (
                    <span className="-mb-2 -me-2 -mt-2 max-xl:[&>svg]:h-11 max-xl:[&>svg]:w-11">
                        <SkyArt part={dayPartOf(session.start)} size={64} />
                    </span>
                )}
            </div>

            <p className="line-clamp-2 text-[13px] font-bold leading-5 text-navy" title={item.name}>{item.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                {/* There is no room for words, so a small icon says where it is */}
                <span className="shrink-0" title={tSchedule(item.location)}>
                    {item.location === "online" ? <Video size={12} /> : <MapPin size={12} />}
                </span>
                <span className="truncate">{names}</span>
            </p>

            {cancelled ? (
                <p className="mt-1 w-fit whitespace-nowrap rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-[#FFFFFF]">
                    {tCancel("cancelled")}
                </p>
            ) : (
                completed && (
                    <p className="mt-1 flex w-fit items-center gap-1 whitespace-nowrap rounded-md bg-[#087F5B] px-1.5 py-0.5 text-[11px] font-bold text-[#FFFFFF]">
                        <CheckCircle2 size={12} />
                        {tSchedule("completed")}
                    </p>
                )
            )}
        </button>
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
