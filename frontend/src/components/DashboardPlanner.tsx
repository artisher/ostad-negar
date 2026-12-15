"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import CalendarWidget from "./CalendarWidget";
import TodaySchedule from "./TodaySchedule";
import LegacyDataBanner from "./LegacyDataBanner";
import Onboarding from "./Onboarding";
import DailySentence from "./DailySentence";
import { NextClassCard, NoClassesYet, UnreportedSessions, hasAnySchedule } from "./DashboardCards";
import { useAppData, useToday } from "@/lib/useAppData";
import { DAY_KEYS } from "@/lib/storage";

/**
 * The first page after login. It answers one question, "what do I do now?",
 * so the order matters: the class on now or next, sessions with no report,
 * the day's schedule with the calendar, and last the sentence of the day.
 */
export default function DashboardPlanner() {
    const locale = useLocale();
    const t = useTranslations("Navigation");
    const today = useToday();
    // null means "today", so the dashboard follows the date past midnight.
    const [pickedDate, setPickedDate] = useState<Date | null>(null);
    const { classes, isLoaded } = useAppData();
    const scheduleRef = useRef<HTMLDivElement>(null);

    const selectedDate = pickedDate ?? today;

    const hasClass = useCallback(
        (date: Date) => {
            const day = DAY_KEYS[date.getDay()];
            return classes.some(
                (item) =>
                    item.status === "active" &&
                    item.schedule.some((session) => session.day === day)
            );
        },
        [classes]
    );

    function pickDate(date: Date) {
        setPickedDate(today && date.toDateString() === today.toDateString() ? null : date);
        // On phones the schedule is above the calendar: bring it back into view,
        // otherwise tapping a day looks like it did nothing.
        const schedule = scheduleRef.current;
        if (schedule && schedule.getBoundingClientRect().top < 0) {
            const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            schedule.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
        }
    }

    // Keep the same shape while loading, so nothing jumps when the data arrives
    if (!today || !selectedDate || !isLoaded) {
        return (
            <div className="space-y-5" aria-busy="true">
                <h1 className="sr-only">{t("dashboard")}</h1>
                <div className="anim-skeleton h-48 rounded-2xl sm:h-40" />
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                    <div className="anim-skeleton h-80 rounded-2xl xl:col-span-2" />
                    <div className="anim-skeleton h-80 rounded-2xl" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <h1 className="sr-only">{t("dashboard")}</h1>

            <LegacyDataBanner />
            <Onboarding />

            {hasAnySchedule(classes) ? <NextClassCard today={today} /> : <NoClassesYet />}
            <UnreportedSessions today={today} />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                <div ref={scheduleRef} className="scroll-mt-24 xl:col-span-2">
                    <TodaySchedule
                        locale={locale}
                        selectedDate={selectedDate}
                        today={today}
                        onBackToToday={() => setPickedDate(null)}
                    />
                </div>

                <div>
                    <CalendarWidget
                        locale={locale}
                        selectedDate={selectedDate}
                        onSelectDate={pickDate}
                        today={today}
                        hasClass={hasClass}
                    />
                </div>
            </div>

            <DailySentence today={today} />
        </div>
    );
}
