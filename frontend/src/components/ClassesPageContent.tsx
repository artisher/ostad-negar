"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localDigits } from "@/lib/site";
import { automaticClassNames } from "@/lib/className";
import {
    LEVELS,
    WEEK_DAYS_FROM_SATURDAY,
    addClass,
    deleteClass,
    findScheduleConflicts,
    setClassStatus,
    timeToMinutes,
    updateClass,
    type ClassLocation,
    type ClassType,
    type ScheduleItem,
    type TeachingClass,
} from "@/lib/storage";
import { useAppData } from "@/lib/useAppData";
import { useHashTarget } from "@/lib/useHashTarget";
import {
    Plus,
    Search,
    BookOpen,
    User,
    Users,
    Video,
    CalendarDays,
    MapPin,
    X,
    Pencil,
    Power,
    Trash2,
    AlertTriangle,
    RotateCcw,
    ChevronDown,
} from "lucide-react";
import { confirmDialog } from "./ConfirmDialog";
import FieldError, { showFirstError } from "./FieldError";
import ClassStudentPicker from "./ClassStudentPicker";
import FormField from "./FormField";
import LanguageField, { chosenLanguage, isLongList, languageChoices, useLanguageName } from "./LanguageField";
import LevelBadge from "./LevelBadge";
import Segmented from "./Segmented";
import TimeSelect from "./TimeSelect";
import { AddFab, FilterToggle, SummaryCard, SummaryStrip } from "./ListParts";

const weekDays = WEEK_DAYS_FROM_SATURDAY;

const emptyForm = {
    /** null = our automatic name; text = written by the teacher */
    name: null as string | null,
    /** "" = not chosen yet (see chosenLanguage) */
    language: "",
    level: "A1",
    /** True once the teacher picked these; until then they follow the student */
    languageChosen: false,
    levelChosen: false,
    type: "private" as ClassType,
    location: "online" as ClassLocation,
    meetingLink: "",
    address: "",
    book: "",
    /** Not asked here: the session reports keep it up to date */
    lastPage: "",
    studentIds: [] as number[],
    schedule: [] as ScheduleItem[],
};

/** Week order (Saturday first), then start time. */
function sortSchedule(schedule: ScheduleItem[]) {
    return [...schedule].sort(
        (a, b) =>
            weekDays.indexOf(a.day) - weekDays.indexOf(b.day) ||
            timeToMinutes(a.start) - timeToMinutes(b.start)
    );
}

/** One time a day, and the same one every day: a single pair of times says it all. */
const hasOneTime = (schedule: ScheduleItem[]) =>
    new Set(schedule.map((item) => item.day)).size === schedule.length &&
    schedule.every((item) => item.start === schedule[0].start && item.end === schedule[0].end);

/** The last time a class can end (see TimeSelect). */
const LAST_TIME = 23 * 60 + 55;

/** Minutes since midnight → "21:05". */
const format = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

function changeTime(item: ScheduleItem, field: "start" | "end", value: string) {
    const next = { ...item, [field]: value };
    const length = timeToMinutes(item.end) - timeToMinutes(item.start);
    // Starting later than the old end: the end moves along, so the class stays as long
    if (field === "start" && length > 0 && timeToMinutes(next.end) <= timeToMinutes(value)) {
        next.end = format(Math.min(timeToMinutes(value) + length, LAST_TIME));
    }
    return next;
}

export default function ClassesPageContent() {
    const t = useTranslations("Classes");
    const languageName = useLanguageName();
    const tWeek = useTranslations("StudentProfile.weekdays");
    const locale = useLocale();
    const num = (value: number) => value.toLocaleString(locale === "fa" ? "fa-IR" : "en-US");
    const { user, students, classes, isLoaded } = useAppData();
    useHashTarget(isLoaded, (id) => [id.replace("class-", "class-m-")]);

    const [editingClassId, setEditingClassId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    // Phones: the filter menus stay folded until asked for
    const [showFilters, setShowFilters] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);
    // Red marks appear once the teacher has tried to save
    const [showErrors, setShowErrors] = useState(false);
    // Each day with its own times, even while they are still the same
    const [timePerDay, setTimePerDay] = useState(false);
    // Link or address, name and book: nothing a new class needs
    const [showDetails, setShowDetails] = useState(false);

    // A student can be in several classes; inactive students are hidden
    // unless they are already in this class.
    const availableStudents = students.filter(
        (student) => student.status === "active" || form.studentIds.includes(student.id)
    );

    const studentName = (id: number) =>
        students.find((student) => student.id === id)?.name ?? "";

    const filteredClasses = useMemo(() => {
        const query = search.trim().toLowerCase();
        const nameOf = (id: number) =>
            students.find((student) => student.id === id)?.name.toLowerCase() ?? "";

        return classes.filter((item) => {
            const matchesSearch =
                !query ||
                item.name.toLowerCase().includes(query) ||
                item.studentIds.some((id) => nameOf(id).includes(query));

            const matchesType = typeFilter === "all" || item.type === typeFilter;
            const matchesStatus = statusFilter === "all" || item.status === statusFilter;

            return matchesSearch && matchesType && matchesStatus;
        });
    }, [classes, students, search, typeFilter, statusFilter]);

    const activeCount = classes.filter((item) => item.status === "active").length;

    // Each student counted once, even if they are in several active classes
    const totalStudents = new Set(
        classes.filter((item) => item.status === "active").flatMap((item) => item.studentIds)
    ).size;

    const hasInvalidTime = form.schedule.some(
        (item) => timeToMinutes(item.end) <= timeToMinutes(item.start)
    );

    const autoNames = (item: Pick<TeachingClass, "type" | "language" | "level" | "schedule" | "studentIds">) =>
        automaticClassNames(
            item,
            item.studentIds.length > 0 ? studentName(item.studentIds[0]) : "",
            {
                group: (subject) => t("autoGroup", { subject }),
                private: (subject) => t("autoPrivate", { subject }),
                weekday: (day) => tWeek(day),
            },
            locale
        );
    const isUsed = (name: string) => classes.some((item) => item.id !== editingClassId && item.name === name);
    const languages = languageChoices(
        user?.languages,
        classes.find((item) => item.id === editingClassId)?.language
    );
    const language = chosenLanguage(form.language, languages);
    const suggestions = autoNames({ ...form, language });
    const autoName = suggestions.find((name) => !isUsed(name)) ?? suggestions[suggestions.length - 1];
    const className = form.name?.trim() || autoName;
    const isNameTaken = isUsed(className);

    const conflicts = useMemo(
        () =>
            isModalOpen
                ? findScheduleConflicts(form.schedule, classes, editingClassId, className)
                : [],
        [isModalOpen, form.schedule, className, classes, editingClassId]
    );

    const daysMissing = form.schedule.length === 0;
    const canSave = language !== "" && !daysMissing && !hasInvalidTime && conflicts.length === 0;

    /** Ends before it starts, or overlaps another class: marked red right away. */
    const isWrongSlot = (slot: ScheduleItem) =>
        timeToMinutes(slot.end) <= timeToMinutes(slot.start) ||
        conflicts.some(
            (other) =>
                other.day === slot.day &&
                timeToMinutes(other.start) < timeToMinutes(slot.end) &&
                timeToMinutes(slot.start) < timeToMinutes(other.end)
        );

    function toggleDay(day: string) {
        setForm((prev) => {
            const exists = prev.schedule.some((item) => item.day === day);
            // Most classes are at the same time every day: start with the last one's
            const { start, end } = prev.schedule.at(-1) ?? { start: "10:00", end: "11:00" };

            return {
                ...prev,
                schedule: exists
                    ? prev.schedule.filter((item) => item.day !== day)
                    : [...prev.schedule, { day, start, end }],
            };
        });
    }

    /** Adds another time on the same day, starting where the last one ends. */
    function addTime(day: string) {
        setForm((prev) => {
            const last = prev.schedule.filter((item) => item.day === day).at(-1);
            const startMinutes = last ? Math.min(timeToMinutes(last.end), 22 * 60) : 10 * 60;
            return {
                ...prev,
                schedule: [
                    ...prev.schedule,
                    { day, start: format(startMinutes), end: format(Math.min(startMinutes + 60, LAST_TIME)) },
                ],
            };
        });
    }

    function removeTime(index: number) {
        setForm((prev) => ({
            ...prev,
            schedule: prev.schedule.filter((_, itemIndex) => itemIndex !== index),
        }));
    }

    /** Changes one time, or (without an index) the time of every day. */
    function updateTime(index: number | null, field: "start" | "end", value: string) {
        setForm((prev) => ({
            ...prev,
            schedule: prev.schedule.map((item, itemIndex) =>
                index === null || itemIndex === index ? changeTime(item, field, value) : item
            ),
        }));
    }

    /** Back to one time for all days: the first one. */
    function mergeTimes() {
        setTimePerDay(false);
        setForm((prev) => {
            const { start, end } = sortSchedule(prev.schedule)[0];
            const days = [...new Set(prev.schedule.map((item) => item.day))];
            return { ...prev, schedule: days.map((day) => ({ day, start, end })) };
        });
    }

    // "/classes#new" (the dashboard's "add class" button) opens the form right away
    useEffect(() => {
        const timer = setTimeout(() => {
            if (window.location.hash !== "#new") return;
            window.history.replaceState(window.history.state, "", window.location.pathname);
            setIsModalOpen(true);
        }, 0);
        return () => clearTimeout(timer);
    }, []);

    function openAddClass() {
        setEditingClassId(null);
        setForm(emptyForm);
        setShowErrors(false);
        setTimePerDay(false);
        setShowDetails(false);
        setIsModalOpen(true);
    }

    function openEditClass(item: TeachingClass) {
        // Still the name we gave it: keep it following the details
        const name = autoNames(item).includes(item.name) ? null : item.name;
        setEditingClassId(item.id);
        setShowErrors(false);
        setTimePerDay(false);
        // Never hide what the teacher wrote before
        setShowDetails(Boolean(name || item.meetingLink || item.address || item.book));
        setForm({
            name,
            language: item.language,
            level: item.level,
            languageChosen: true,
            levelChosen: true,
            type: item.type,
            location: item.location,
            meetingLink: item.meetingLink,
            address: item.address,
            book: item.book,
            lastPage: item.lastPage,
            studentIds: [...item.studentIds],
            schedule: item.schedule.map((session) => ({ ...session })),
        });
        setIsModalOpen(true);
    }

    function closeClassModal() {
        setIsModalOpen(false);
        setEditingClassId(null);
        setForm(emptyForm);
    }

    function toggleStudent(studentId: number) {
        setForm((prev) => {
            if (prev.studentIds.includes(studentId)) {
                return { ...prev, studentIds: prev.studentIds.filter((id) => id !== studentId) };
            }

            // The class starts with the language and level of its (first) student
            const student = students.find((item) => item.id === studentId);
            const leads = student && (prev.type === "private" || prev.studentIds.length === 0);

            // A private class has exactly one student
            return {
                ...prev,
                // Only a language this teacher teaches
                ...(leads && !prev.languageChosen && languages.includes(student.language)
                    ? { language: student.language }
                    : {}),
                ...(leads && !prev.levelChosen ? { level: student.level } : {}),
                studentIds: prev.type === "private" ? [studentId] : [...prev.studentIds, studentId],
            };
        });
    }

    async function handleSaveClass(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (isSaving) return;
        if (!canSave) {
            setShowErrors(true);
            showFirstError(e.currentTarget);
            return;
        }
        if (form.type === "private" && form.studentIds.length > 1) return;

        const details = {
            name: className,
            language,
            level: form.level,
            type: form.type,
            location: form.location,
            meetingLink: form.location === "online" ? form.meetingLink.trim() : "",
            address: form.location === "inPerson" ? form.address.trim() : "",
            book: form.book.trim(),
            lastPage: form.lastPage.trim(),
            studentIds: form.studentIds,
            schedule: sortSchedule(form.schedule),
        };

        setIsSaving(true);
        const saved =
            editingClassId !== null ? await updateClass(editingClassId, details) : await addClass(details);
        setIsSaving(false);

        // On failure the form stays open (the error is shown at the top)
        if (saved) closeClassModal();
    }

    function toggleClassStatus(item: TeachingClass) {
        void setClassStatus(item.id, item.status === "active" ? "inactive" : "active");
    }

    async function handleDeleteClass(item: TeachingClass) {
        if (await confirmDialog({ message: t("confirmDelete", { name: item.name }), danger: true })) {
            void deleteClass(item.id);
        }
    }

    const oneTime = !timePerDay && hasOneTime(form.schedule);

    // Days in week order, each with its times (keeping each time's index in form.schedule)
    const scheduleByDay = weekDays
        .map((day) => ({
            day,
            slots: form.schedule
                .map((item, index) => ({ item, index }))
                .filter(({ item }) => item.day === day),
        }))
        .filter(({ slots }) => slots.length > 0);

    function renderActions(item: TeachingClass) {
        return (
            <div className="flex items-center justify-end gap-1">
                <IconButton label={t("editClass")} onClick={() => openEditClass(item)}>
                    <Pencil size={17} />
                </IconButton>

                <IconButton
                    label={item.status === "active" ? t("deactivateClass") : t("activateClass")}
                    onClick={() => toggleClassStatus(item)}
                >
                    <Power
                        size={17}
                        className={item.status === "active" ? "text-emerald-600" : "text-red-700"}
                    />
                </IconButton>

                <IconButton label={t("deleteClass")} onClick={() => handleDeleteClass(item)} danger>
                    <Trash2 size={17} />
                </IconButton>
            </div>
        );
    }

    /** "Sat 16:00 · Mon 18:00" for the phone cards. */
    function scheduleLine(item: TeachingClass) {
        return sortSchedule(item.schedule)
            .map((slot) => `${t(`weekdays.${slot.day}`)} ${localDigits(slot.start, locale)}`)
            .join(" · ");
    }

    return (
        <div className="space-y-4 sm:space-y-6">
            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                    <p className="mt-2 hidden text-sm text-slate-500 sm:block">{t("subtitle")}</p>
                </div>

                <button
                    type="button"
                    onClick={openAddClass}
                    className="hidden items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-2 sm:flex"
                >
                    <Plus size={18} />
                    {t("addClass")}
                </button>
            </div>

            <AddFab label={t("addClass")} onClick={openAddClass} />

            {/* Summary */}
            <SummaryStrip>
                <SummaryCard title={t("totalClasses")} value={num(classes.length)} icon={<BookOpen size={14} />} />
                <SummaryCard title={t("activeClasses")} value={num(activeCount)} icon={<CalendarDays size={14} />} />
                <SummaryCard title={t("studentsInClasses")} value={num(totalStudents)} icon={<Users size={14} />} />
            </SummaryStrip>

            {/* Filters */}
            <div className="rounded-2xl border border-line bg-white p-3 sm:p-4">
                <div className="flex flex-col gap-3 lg:flex-row">
                    <div className="flex flex-1 gap-2">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            aria-label={t("searchPlaceholder")}
                            placeholder={t("searchPlaceholder")}
                            className="w-full rounded-xl border border-line bg-mist py-3 pe-4 ps-11 text-sm outline-none focus:border-navy"
                        />
                    </div>
                    <FilterToggle
                        open={showFilters}
                        onToggle={() => setShowFilters((open) => !open)}
                        active={typeFilter !== "all" || statusFilter !== "all"}
                    />
                    </div>

                    <div className={`${showFilters ? "anim-drop grid" : "hidden"} grid-cols-2 gap-3 sm:flex sm:flex-row`}>
                        <select
                            aria-label={t("allTypes")}
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                        >
                            <option value="all">{t("allTypes")}</option>
                            <option value="private">{t("private")}</option>
                            <option value="group">{t("group")}</option>
                        </select>

                        <select
                            aria-label={t("allStatuses")}
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                        >
                            <option value="all">{t("allStatuses")}</option>
                            <option value="active">{t("active")}</option>
                            <option value="inactive">{t("inactive")}</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Class List */}
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="font-bold text-navy">{t("classList")}</h2>
                    <span className="text-xs text-slate-400">
                        {num(filteredClasses.length)} {t("classesFound")}
                    </span>
                </div>

                {filteredClasses.length === 0 ? (
                    <div className="px-5 py-16 text-center">
                        <BookOpen className="mx-auto mb-3 text-slate-300" size={36} />
                        <p className="font-semibold text-navy">{t(classes.length === 0 ? "firstClass" : "noClasses")}</p>
                        <p className="mt-2 text-sm text-slate-400">{t(classes.length === 0 ? "firstClassDescription" : "noClassesDescription")}</p>
                    </div>
                ) : (
                    <>
                    {/* Phones: one card per class */}
                    <ul className="anim-stagger divide-y divide-line md:hidden">
                        {filteredClasses.map((item) => (
                            <li key={item.id} id={`class-m-${item.id}`} className="search-target scroll-mt-24 px-4 py-3.5">
                                <div className="flex items-start gap-3">
                                    <button
                                        type="button"
                                        onClick={() => openEditClass(item)}
                                        className="min-w-0 flex-1 text-start"
                                    >
                                        <span className="flex items-center gap-2">
                                            <span
                                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.status === "active" ? "bg-emerald-500" : "bg-red-500"}`}
                                                title={t(item.status)}
                                            />
                                            <span className="truncate text-sm font-bold text-navy">{item.name}</span>
                                        </span>
                                        <span className="mt-1 block truncate text-xs text-slate-500">
                                            {languageName(item.language)} · {item.level} · {t(item.type)} · {t(item.location)}
                                        </span>
                                        {item.schedule.length > 0 && (
                                            <span className="mt-1.5 flex items-center gap-1.5 text-xs text-navy">
                                                <CalendarDays size={13} className="shrink-0 text-slate-400" />
                                                <span className="truncate">{scheduleLine(item)}</span>
                                            </span>
                                        )}
                                        <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                                            <Users size={13} className="shrink-0 text-slate-400" />
                                            <span className="truncate">
                                                {item.studentIds.map(studentName).filter(Boolean).join("، ") || "—"}
                                            </span>
                                        </span>
                                    </button>
                                    {renderActions(item)}
                                </div>
                            </li>
                        ))}
                    </ul>

                    <div className="hidden overflow-x-auto md:block">
                        <table className="w-full min-w-[850px] text-start">
                            <thead className="bg-mist text-xs text-slate-500">
                                <tr>
                                    <th className="px-4 py-4 text-start font-medium">{t("className")}</th>
                                    <th className="px-4 py-4 text-start font-medium">{t("languageLevel")}</th>
                                    <th className="px-4 py-4 text-start font-medium">{t("type")}</th>
                                    <th className="px-4 py-4 text-start font-medium">{t("students")}</th>
                                    <th className="px-4 py-4 text-start font-medium">{t("schedule")}</th>
                                    <th className="px-4 py-4 text-start font-medium">{t("status")}</th>
                                    <th className="px-4 py-4 text-end font-medium">{t("actions")}</th>
                                </tr>
                            </thead>

                            <tbody className="anim-stagger divide-y divide-line">
                                {filteredClasses.map((item) => (
                                    <tr key={item.id} id={`class-${item.id}`} className="search-target scroll-mt-24 transition hover:bg-haze">
                                        <td className="px-4 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-navy">
                                                    <BookOpen size={19} />
                                                </div>
                                                <div>
                                                    <p className="min-w-36 text-sm font-semibold leading-6 text-navy">{item.name}</p>
                                                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                                                        <MapPin size={12} />
                                                        {t(item.location)}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-4 py-4">
                                            <p className="text-sm text-slate-600">{languageName(item.language)}</p>
                                            <LevelBadge level={item.level} className="mt-1" />
                                        </td>

                                        <td className="px-4 py-4 text-sm text-slate-600">{t(item.type)}</td>

                                        <td className="px-4 py-4">
                                            <div className="flex max-w-48 items-center gap-2 text-sm text-slate-600">
                                                <Users size={15} className="shrink-0 text-slate-400" />
                                                <span className="truncate">
                                                    {item.studentIds.map(studentName).filter(Boolean).join("، ") || "—"}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-4 py-4">
                                            <div className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-600">
                                                <CalendarDays size={15} className="shrink-0 text-slate-400" />
                                                {t("weeklySessions", { count: item.schedule.length })}
                                            </div>
                                        </td>

                                        <td className="px-4 py-4">
                                            <span
                                                className={`rounded-full px-3 py-1.5 text-xs font-medium ${item.status === "active"
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-red-50 text-red-700"
                                                    }`}
                                            >
                                                {t(item.status)}
                                            </span>
                                        </td>

                                        <td className="px-4 py-4">
                                            {renderActions(item)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    </>
                )}
            </div>

            {/* Add / Edit Class Modal */}
            {isModalOpen && (
                <div className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4">
                    {/* The title and the buttons stay in view; only the middle scrolls */}
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="class-form-title"
                        className="anim-sheet flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
                            <h2 id="class-form-title" className="text-lg font-bold text-navy">
                                {editingClassId !== null ? t("editClass") : t("addClass")}
                            </h2>
                            <button
                                type="button"
                                onClick={closeClassModal}
                                aria-label={t("close")}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveClass} noValidate className="flex min-h-0 flex-1 flex-col">
                            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
                                    <Segmented
                                        label={t("type")}
                                        value={form.type}
                                        onChange={(type) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                type,
                                                studentIds: type === "private" ? prev.studentIds.slice(0, 1) : prev.studentIds,
                                            }))
                                        }
                                        options={[
                                            { value: "private", label: t("private"), icon: <User size={16} /> },
                                            { value: "group", label: t("group"), icon: <Users size={16} /> },
                                        ]}
                                    />
                                        <ClassStudentPicker
                                            students={availableStudents}
                                            classes={classes}
                                            classId={editingClassId}
                                            type={form.type}
                                            selectedIds={form.studentIds}
                                            onToggle={toggleStudent}
                                        />
                                <div
                                    className={`grid gap-3 ${languages.length === 1 ? "" : isLongList(languages) ? "grid-cols-2" : "grid-cols-[1fr_5.5rem]"}`}
                                >
                                    <LanguageField
                                        label={t("language")}
                                        choices={languages}
                                        value={language}
                                        onChange={(value) => setForm({ ...form, language: value, languageChosen: true })}
                                        showError={showErrors}
                                    />

                                    <FormField label={t("level")}>
                                        <select
                                            value={form.level}
                                            onChange={(e) => setForm({ ...form, level: e.target.value, levelChosen: true })}
                                            className="form-select"
                                        >
                                            {LEVELS.map((level) => (
                                                <option key={level}>{level}</option>
                                            ))}
                                        </select>
                                    </FormField>
                                </div>

                                <div>
                                    <p className="mb-2 text-sm font-medium text-navy">{t("daysAndTime")}</p>
                                    <div className="grid grid-cols-7 gap-1.5">
                                        {weekDays.map((day) => {
                                            const selected = form.schedule.some((item) => item.day === day);

                                            return (
                                                <button
                                                    key={day}
                                                    type="button"
                                                    onClick={() => toggleDay(day)}
                                                    aria-pressed={selected}
                                                    aria-label={tWeek(day)}
                                                    data-invalid={showErrors && daysMissing}
                                                    className={`rounded-lg border py-3 transition ${selected
                                                        ? "border-navy bg-navy text-white"
                                                        : showErrors && daysMissing
                                                        ? "border-red-500 text-red-700 hover:bg-red-50"
                                                        : "border-line text-slate-600 hover:bg-slate-50"
                                                        }`}
                                                >
                                                    {/* Phones: one letter, so the week fits on one line */}
                                                    <span className="sm:hidden">{t(`weekdays.${day}`)}</span>
                                                    <span className="hidden text-xs font-medium sm:inline">{tWeek(day)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {showErrors && daysMissing && <FieldError>{t("selectAtLeastOneDay")}</FieldError>}
                                </div>

                                {!daysMissing && oneTime && (
                                    <div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <TimeSelect
                                                label={t("startTime")}
                                                value={form.schedule[0].start}
                                                onChange={(value) => updateTime(null, "start", value)}
                                                invalid={form.schedule.some(isWrongSlot)}
                                            />
                                            <TimeSelect
                                                label={t("endTime")}
                                                value={form.schedule[0].end}
                                                onChange={(value) => updateTime(null, "end", value)}
                                                invalid={form.schedule.some(isWrongSlot)}
                                            />
                                        </div>
                                        {form.schedule.length > 1 ? (
                                            <TextButton onClick={() => setTimePerDay(true)}>{t("differentTimes")}</TextButton>
                                        ) : (
                                            <TextButton onClick={() => addTime(form.schedule[0].day)}>
                                                <Plus size={14} />
                                                {t("addTime")}
                                            </TextButton>
                                        )}
                                    </div>
                                )}

                                {!daysMissing && !oneTime && (
                                    <div>
                                        <div className="divide-y divide-line rounded-xl border border-line px-3">
                                            {scheduleByDay.map(({ day, slots }) => (
                                                <div key={day} className="space-y-2 py-3">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-sm font-semibold text-navy">{tWeek(day)}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => addTime(day)}
                                                            aria-label={`${t("addTime")} (${tWeek(day)})`}
                                                            title={t("addTime")}
                                                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy"
                                                        >
                                                            <Plus size={16} />
                                                        </button>
                                                    </div>
                                                    {slots.map(({ item, index }) => (
                                                        <div key={index} className="flex items-center gap-2">
                                                            <div className="flex-1">
                                                                <TimeSelect
                                                                    hideLabel
                                                                    label={t("startTime")}
                                                                    value={item.start}
                                                                    onChange={(value) => updateTime(index, "start", value)}
                                                                    invalid={isWrongSlot(item)}
                                                                />
                                                            </div>
                                                            <span className="text-xs text-slate-500">{t("until")}</span>
                                                            <div className="flex-1">
                                                                <TimeSelect
                                                                    hideLabel
                                                                    label={t("endTime")}
                                                                    value={item.end}
                                                                    onChange={(value) => updateTime(index, "end", value)}
                                                                    invalid={isWrongSlot(item)}
                                                                />
                                                            </div>
                                                            {slots.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeTime(index)}
                                                                    aria-label={t("removeTime")}
                                                                    title={t("removeTime")}
                                                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                                                >
                                                                    <X size={16} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                        <TextButton onClick={mergeTimes}>{t("sameTime")}</TextButton>
                                    </div>
                                )}
                                {(hasInvalidTime || conflicts.length > 0) && (
                                    <div className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                        {hasInvalidTime && (
                                            <p className="flex items-start gap-2">
                                                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                                {t("invalidTime")}
                                            </p>
                                        )}
                                        {conflicts.map((conflict, index) => (
                                            <p key={index} className="flex items-start gap-2">
                                                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                                <span>
                                                    {t("conflict", {
                                                        className: conflict.className,
                                                        day: tWeek(conflict.day),
                                                        start: localDigits(conflict.start, locale),
                                                        end: localDigits(conflict.end, locale),
                                                    })}
                                                </span>
                                            </p>
                                        ))}
                                    </div>
                                )}

                                    <Segmented
                                        label={t("location")}
                                        value={form.location}
                                        onChange={(location) => setForm((prev) => ({ ...prev, location }))}
                                        options={[
                                            { value: "online", label: t("online"), icon: <Video size={16} /> },
                                            { value: "inPerson", label: t("inPerson"), icon: <MapPin size={16} /> },
                                        ]}
                                    />

                                <div className="border-t border-line pt-1">
                                <button
                                    type="button"
                                    onClick={() => setShowDetails((open) => !open)}
                                    aria-expanded={showDetails}
                                    className="flex w-full items-center justify-between py-3 text-navy"
                                >
                                    <span className="text-sm font-semibold">
                                        {t("moreDetails")}{" "}
                                        <span className="text-xs font-normal text-slate-500">
                                            {t(form.location === "online" ? "moreOnline" : "moreInPerson")}
                                        </span>
                                    </span>
                                    <ChevronDown
                                        size={17}
                                        className={`shrink-0 text-slate-400 transition-transform ${showDetails ? "rotate-180" : ""}`}
                                    />
                                </button>
                                {showDetails && (
                                <div className="anim-drop space-y-4 pt-2">
                                {form.location === "online" ? (
                                    <FormField label={t("meetingLink")}>
                                        <input
                                            type="text"
                                            inputMode="url"
                                            dir="ltr"
                                            value={form.meetingLink}
                                            onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                                            placeholder="https://meet.google.com/..."
                                            className="form-select"
                                        />
                                    </FormField>
                                ) : (
                                    <FormField label={t("address")}>
                                        <textarea
                                            rows={2}
                                            value={form.address}
                                            onChange={(e) => setForm({ ...form, address: e.target.value })}
                                            placeholder={t("addressPlaceholder")}
                                            className="form-select"
                                        />
                                    </FormField>
                                )}
                                <div>
                                    <label htmlFor="class-name" className="mb-2 block text-sm font-medium text-navy">
                                        {t("className")}
                                    </label>
                                    <input
                                        id="class-name"
                                        maxLength={100}
                                        value={form.name ?? autoName}
                                        placeholder={autoName}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        onBlur={() => {
                                            // Left empty or unchanged: back to the automatic name
                                            const typed = form.name?.trim();
                                            if (typed === "" || typed === autoName) setForm({ ...form, name: null });
                                        }}
                                        className="form-select"
                                    />
                                    {form.name === null ? (
                                        <p className="mt-1.5 text-xs text-slate-500">{t("autoNameHint")}</p>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setForm({ ...form, name: null })}
                                            className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline"
                                        >
                                            <RotateCcw size={13} />
                                            {t("useAutoName")}
                                        </button>
                                    )}
                                    {isNameTaken && (
                                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                                            <AlertTriangle size={14} className="shrink-0" />
                                            {t("nameTaken")}
                                        </p>
                                    )}
                                </div>
                                <FormField label={t("book")}>
                                    <input
                                        value={form.book}
                                        onChange={(e) => setForm({ ...form, book: e.target.value })}
                                        placeholder={t("bookPlaceholder")}
                                        className="form-select"
                                    />
                                </FormField>
                                </div>
                                )}
                                </div>
                            </div>

                            <div className="space-y-3 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
                            {showErrors && !canSave && (
                                <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
                                    <AlertTriangle size={16} className="shrink-0" />
                                    {t("fixErrors")}
                                </p>
                            )}
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={closeClassModal}
                                    className="flex-1 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {editingClassId !== null ? t("updateClass") : t("saveClass")}
                                </button>
                            </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function IconButton({
    label,
    onClick,
    danger = false,
    children,
}: {
    label: string;
    onClick: () => void;
    danger?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={label}
            aria-label={label}
            className={`rounded-lg p-2 text-slate-400 transition ${danger ? "hover:bg-red-50 hover:text-red-700" : "hover:bg-slate-100 hover:text-navy"}`}
        >
            {children}
        </button>
    );
}


/** A small extra action under a field. (Text sizes only work inside a button: globals.css resets its font.) */
function TextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="mt-2 block py-1 text-navy hover:underline"
        >
            <span className="flex items-center gap-1.5 text-xs font-semibold">{children}</span>
        </button>
    );
}
