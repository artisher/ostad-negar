
"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "motion/react";

import {
    ChevronLeft,
    ChevronRight,
    CalendarDays,
} from "lucide-react";

type CalendarWidgetProps = {
    locale: string;
    selectedDate: Date;
    onSelectDate: (date: Date) => void;
    today: Date;
    /** Returns true when the teacher has a class on this date (shown as a dot). */
    hasClass?: (date: Date) => boolean;
};

type CalendarSystem = "persian" | "gregory";

function getCalendarParts(date: Date, calendar: CalendarSystem) {
    // Month boundaries follow the calendar of the current language:
    // Persian (Shamsi) months in Persian, Gregorian months in English.
    const formatter = new Intl.DateTimeFormat(
        `en-US-u-ca-${calendar}`,
        {
            year: "numeric",
            month: "numeric",
            day: "numeric",
        }
    );

    const parts = formatter.formatToParts(date);

    return {
        year: Number(parts.find((part) => part.type === "year")?.value),
        month: Number(parts.find((part) => part.type === "month")?.value),
        day: Number(parts.find((part) => part.type === "day")?.value),
    };
}

function sameCalendarMonth(a: Date, b: Date, calendar: CalendarSystem) {
    const first = getCalendarParts(a, calendar);
    const second = getCalendarParts(b, calendar);

    return first.year === second.year && first.month === second.month;
}

function getMonthDates(anchor: Date, calendar: CalendarSystem) {
    const dates: Date[] = [];

    for (let offset = -20; offset <= 40; offset++) {
        const date = new Date(anchor);
        date.setDate(anchor.getDate() + offset);

        if (sameCalendarMonth(date, anchor, calendar)) {
            dates.push(date);
        }
    }

    return dates;
}

function dateKey(date: Date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export default function CalendarWidget({
    locale,
    selectedDate,
    onSelectDate,
    today,
    hasClass,
}: CalendarWidgetProps) {
    const t = useTranslations("Calendar");
    const shouldReduceMotion = useReducedMotion();

    const [monthAnchor, setMonthAnchor] = useState(today);
    const [monthDirection, setMonthDirection] = useState(1);

    const isPersian = locale === "fa";
    const calendar: CalendarSystem = isPersian ? "persian" : "gregory";

    const calendarLocale = isPersian
        ? "fa-IR-u-ca-persian"
        : "en-US";

    const dates = useMemo(
        () => getMonthDates(monthAnchor, calendar),
        [monthAnchor, calendar]
    );

    const firstDate = dates[0];

    const weekStart = isPersian ? 6 : 0;
    const leadingDays = (firstDate.getDay() - weekStart + 7) % 7;

    const cells: (Date | null)[] = [
        ...Array(leadingDays).fill(null),
        ...dates,
    ];

    while (cells.length % 7 !== 0) {
        cells.push(null);
    }

    const monthTitle = new Intl.DateTimeFormat(
        calendarLocale,
        {
            month: "long",
            year: "numeric",
        }
    ).format(monthAnchor);

    const formatDay = (date: Date) =>
        new Intl.DateTimeFormat(calendarLocale, {
            day: "numeric",
        }).format(date);

    const weekdays = isPersian
        ? [
            t("weekdays.sat"),
            t("weekdays.sun"),
            t("weekdays.mon"),
            t("weekdays.tue"),
            t("weekdays.wed"),
            t("weekdays.thu"),
            t("weekdays.fri"),
        ]
        : [
            t("weekdays.sun"),
            t("weekdays.mon"),
            t("weekdays.tue"),
            t("weekdays.wed"),
            t("weekdays.thu"),
            t("weekdays.fri"),
            t("weekdays.sat"),
        ];

    function changeMonth(direction: -1 | 1) {
        const nextAnchor = new Date(firstDate);

        nextAnchor.setDate(
            nextAnchor.getDate() + (direction === 1 ? 35 : -15)
        );

        setMonthDirection(direction);
        setMonthAnchor(nextAnchor);
    }

    function goToToday() {
        const target = getCalendarParts(today, calendar);
        const current = getCalendarParts(monthAnchor, calendar);

        setMonthDirection(
            target.year > current.year ||
                (target.year === current.year && target.month > current.month)
                ? 1
                : -1
        );

        setMonthAnchor(today);
        onSelectDate(today);
    }

    const isToday = (date: Date) =>
        dateKey(date) === dateKey(today);

    const isSelected = (date: Date) =>
        dateKey(date) === dateKey(selectedDate);

    const monthVariants = {
        enter: (direction: number) => ({
            opacity: shouldReduceMotion ? 1 : 0,
            x: shouldReduceMotion ? 0 : direction * 35,
        }),
        center: {
            opacity: 1,
            x: 0,
        },
        exit: (direction: number) => ({
            opacity: shouldReduceMotion ? 1 : 0,
            x: shouldReduceMotion ? 0 : direction * -35,
        }),
    };

    return (
        <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="overflow-hidden rounded-2xl border border-edge bg-white shadow-[0_2px_8px_rgba(11,31,59,0.04)]"
        >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-line bg-haze px-5 py-4">
                <div className="flex items-center gap-2.5">
                    <motion.div
                        whileHover={shouldReduceMotion ? undefined : {
                            rotate: 10,
                            scale: 1.08,
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft text-navy"
                    >
                        <CalendarDays size={18} />
                    </motion.div>

                    <h2 className="font-bold text-navy">
                        {t("title")}
                    </h2>
                </div>

                <motion.button
                    type="button"
                    onClick={goToToday}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.05 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-navy transition hover:bg-soft"
                >
                    {t("today")}
                </motion.button>
            </div>

            <div className="p-5">

                {/* Month navigation */}
                <div className="mb-5 flex items-center justify-between">
                    <motion.button
                        type="button"
                        aria-label={t("previousMonth")}
                        onClick={() => changeMonth(-1)}
                        whileHover={shouldReduceMotion ? undefined : {
                            scale: 1.1,
                            x: -2,
                        }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
                        className="rounded-xl border border-edge bg-white p-2 text-ink transition hover:border-slate-300 hover:bg-canvas hover:text-navy"
                    >
                        <ChevronLeft size={17} className="rtl:rotate-180" />
                    </motion.button>

                    <AnimatePresence mode="wait" initial={false} custom={monthDirection}>
                        <motion.h3
                            key={monthTitle}
                            custom={monthDirection}
                            variants={monthVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                                duration: shouldReduceMotion ? 0 : 0.3,
                                ease: "easeInOut",
                            }}
                            className="text-sm font-bold text-navy"
                        >
                            {monthTitle}
                        </motion.h3>
                    </AnimatePresence>

                    <motion.button
                        type="button"
                        aria-label={t("nextMonth")}
                        onClick={() => changeMonth(1)}
                        whileHover={shouldReduceMotion ? undefined : {
                            scale: 1.1,
                            x: 2,
                        }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
                        className="rounded-xl border border-edge bg-white p-2 text-ink transition hover:border-slate-300 hover:bg-canvas hover:text-navy"
                    >
                        <ChevronRight size={17} className="rtl:rotate-180" />
                    </motion.button>
                </div>

                {/* Weekdays and dates */}
                <LayoutGroup id="calendar-days">
                    <div className="grid grid-cols-7 gap-y-2">
                        {weekdays.map((day, index) => (
                            <motion.div
                                key={`${day}-${index}`}
                                initial={shouldReduceMotion ? false : { opacity: 0, y: -5 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                    delay: shouldReduceMotion ? 0 : index * 0.025,
                                }}
                                className="pb-3 text-center text-[11px] font-bold text-slate-400"
                            >
                                {day}
                            </motion.div>
                        ))}

                        <AnimatePresence mode="wait" initial={false} custom={monthDirection}>
                            <motion.div
                                key={monthTitle}
                                custom={monthDirection}
                                variants={monthVariants}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                transition={{
                                    duration: shouldReduceMotion ? 0 : 0.28,
                                    ease: "easeInOut",
                                }}
                                className="col-span-7 grid grid-cols-7 gap-y-2"
                            >
                                {cells.map((date, index) => {
                                    if (!date) {
                                        return (
                                            <div
                                                key={`empty-${index}`}
                                                className="h-9"
                                            />
                                        );
                                    }

                                    const selected = isSelected(date);
                                    const current = isToday(date);

                                    return (
                                        <motion.button
                                            key={dateKey(date)}
                                            type="button"
                                            onClick={() => onSelectDate(date)}
                                            aria-pressed={selected}
                                            initial={
                                                shouldReduceMotion
                                                    ? false
                                                    : { opacity: 0, scale: 0.7, y: 8 }
                                            }
                                            animate={{
                                                opacity: 1,
                                                scale: 1,
                                                y: 0,
                                            }}
                                            transition={{
                                                delay: shouldReduceMotion
                                                    ? 0
                                                    : Math.min(index * 0.012, 0.35),
                                                type: "spring",
                                                stiffness: 260,
                                                damping: 20,
                                            }}
                                            whileHover={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : { scale: 1.14, y: -2 }
                                            }
                                            whileTap={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : { scale: 0.88 }
                                            }
                                            className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-sm transition-colors duration-200 ${selected
                                                    ? "font-bold text-white"
                                                    : current
                                                        ? "border border-mint bg-emerald-50 font-bold text-mint-dark"
                                                        : "text-slate-600 hover:bg-soft hover:text-navy"
                                                }`}
                                        >
                                            {selected && (
                                                <motion.span
                                                    layoutId="selected-calendar-day"
                                                    className="absolute inset-0 rounded-xl bg-navy shadow-md shadow-navy/20"
                                                    transition={{
                                                        type: "spring",
                                                        stiffness: 350,
                                                        damping: 28,
                                                    }}
                                                />
                                            )}

                                            <span className="relative z-10">
                                                {formatDay(date)}
                                            </span>

                                            {hasClass?.(date) && (
                                                <span
                                                    aria-hidden="true"
                                                    className={`absolute bottom-1 left-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 rounded-full ${selected ? "bg-white" : "bg-mint"}`}
                                                />
                                            )}
                                        </motion.button>
                                    );
                                })}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </LayoutGroup>

                {/* Selected date */}
                <motion.div
                    key={dateKey(selectedDate)}
                    initial={shouldReduceMotion ? false : {
                        opacity: 0,
                        y: 8,
                    }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="mt-5 flex items-center justify-between rounded-xl border border-line bg-mist px-3 py-3"
                >
                    <span className="text-xs font-medium text-slate-500">
                        {t("selectedDate")}
                    </span>

                    <span className="text-xs font-bold text-navy">
                        {new Intl.DateTimeFormat(calendarLocale, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                        }).format(selectedDate)}
                    </span>
                </motion.div>
            </div>
        </motion.section>
    );
}
