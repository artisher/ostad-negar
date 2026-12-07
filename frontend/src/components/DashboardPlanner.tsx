"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BookOpen, CalendarDays, NotebookPen, UserPlus, Users, ClipboardCheck } from "lucide-react";
import CalendarWidget from "./CalendarWidget";
import TodaySchedule from "./TodaySchedule";
import LegacyDataBanner from "./LegacyDataBanner";
import Onboarding from "./Onboarding";
import DailySentence from "./DailySentence";
import AnimatedNumber from "./AnimatedNumber";
import { NextClassCard, NoClassesYet, UnreportedSessions, hasAnySchedule } from "./DashboardCards";
import { Link } from "@/i18n/navigation";
import { useAppData, useToday } from "@/lib/useAppData";
import { DAY_KEYS, getSessionsForDate, loadLessons } from "@/lib/storage";

export default function DashboardPlanner() {
    const locale = useLocale();
    const t = useTranslations("Dashboard");
    const today = useToday();
    // null means "today", so the dashboard follows the date past midnight.
    const [pickedDate, setPickedDate] = useState<Date | null>(null);
    const { students, classes, settings, version, isLoaded } = useAppData();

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

    const stats = useMemo(() => {
        const activeClasses = classes.filter((item) => item.status === "active");

        // Homework from each class's latest lesson that is not checked yet
        const pendingHomework = activeClasses.filter((item) => {
            const latest = loadLessons(item.id).sort((a, b) => b.date.localeCompare(a.date))[0];
            return latest?.homework && latest.homeworkStatus === "pending";
        }).length;

        return {
            todayClasses: today ? getSessionsForDate(classes, today).length : 0,
            activeStudents: students.filter((student) => student.status === "active").length,
            activeClasses: activeClasses.length,
            pendingHomework,
        };
        // version changes whenever a lesson is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classes, students, today, version]);

    const name = settings.teacherName.trim();

    return (
        <div className="space-y-6">
            {/* Welcome */}
            <div className="anim-rise flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                    <h1 className="text-2xl font-bold text-navy">
                        {name ? t("welcomeName", { name }) : t("welcomeNoName")}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">{t("subtitle")}</p>
                </div>
                {!name && (
                    <Link href="/settings" className="text-sm font-medium text-mint-dark hover:underline">
                        {t("setName")}
                    </Link>
                )}
            </div>

            {today && isLoaded && <DailySentence today={today} />}

            <LegacyDataBanner />

            {isLoaded && <Onboarding />}

            {/* What matters now: the class on now or next, and sessions with no report */}
            {today && isLoaded && (
                <div className="space-y-3">
                    {hasAnySchedule(classes) ? <NextClassCard today={today} /> : <NoClassesYet />}
                    <UnreportedSessions today={today} />
                </div>
            )}

            {/* Small summary */}
            <div className="anim-stagger flex flex-wrap gap-2">
                <Stat icon={<CalendarDays size={15} />} label={t("todayClasses")} value={stats.todayClasses} locale={locale} />
                <Stat icon={<Users size={15} />} label={t("activeStudents")} value={stats.activeStudents} locale={locale} />
                <Stat icon={<BookOpen size={15} />} label={t("activeClasses")} value={stats.activeClasses} locale={locale} />
                {stats.pendingHomework > 0 && (
                    <Stat icon={<ClipboardCheck size={15} />} label={t("pendingHomework")} value={stats.pendingHomework} locale={locale} />
                )}
            </div>

            {/* Schedule + calendar (rendered once the browser knows today's date) */}
            {today && selectedDate ? (
                <div className="anim-rise grid grid-cols-1 gap-6 xl:grid-cols-3" style={{ animationDelay: "120ms" }}>
                    <div className="xl:col-span-2">
                        <TodaySchedule locale={locale} selectedDate={selectedDate} today={today} />
                    </div>

                    <div>
                        <CalendarWidget
                            locale={locale}
                            selectedDate={selectedDate}
                            onSelectDate={setPickedDate}
                            today={today}
                            hasClass={hasClass}
                        />
                    </div>
                </div>
            ) : (
                <div className="min-h-64 rounded-xl border border-line bg-white" />
            )}

            {/* Quick actions */}
            <div>
                <h2 className="mb-3 text-sm font-bold text-navy">{t("quickActions")}</h2>
                <div className="anim-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <QuickAction href="/students" icon={<UserPlus size={19} />} title={t("addStudent")} description={t("addStudentDescription")} />
                    <QuickAction href="/classes" icon={<BookOpen size={19} />} title={t("addClass")} description={t("addClassDescription")} />
                    <QuickAction href="/calendar" icon={<CalendarDays size={19} />} title={t("calendar")} description={t("calendarDescription")} />
                    <QuickAction href="/notes" icon={<NotebookPen size={19} />} title={t("notes")} description={t("notesDescription")} />
                </div>
            </div>
        </div>
    );
}

function Stat({ icon, label, value, locale }: { icon: React.ReactNode; label: string; value: number; locale: string }) {
    return (
        <div className="flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pe-3.5 ps-2 text-xs text-slate-600">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-soft text-navy">{icon}</span>
            <span className="font-bold text-navy">
                <AnimatedNumber value={value} locale={locale} />
            </span>
            {label}
        </div>
    );
}

function QuickAction({
    href,
    icon,
    title,
    description,
}: {
    href: string;
    icon: React.ReactNode;
    title: string;
    description: string;
}) {
    return (
        <Link
            href={href}
            className="lift group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-navy"
        >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-white transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                {icon}
            </span>
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-navy">{title}</span>
                <span className="block truncate text-xs text-slate-500">{description}</span>
            </span>
        </Link>
    );
}
