"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localDigits } from "@/lib/site";
import { automaticClassNames } from "@/lib/className";
import {
    LANGUAGES,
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
    Users,
    CalendarDays,
    MapPin,
    X,
    Pencil,
    Power,
    Trash2,
    AlertTriangle,
    RotateCcw,
} from "lucide-react";
import { confirmDialog } from "./ConfirmDialog";
import FieldError, { showFirstError } from "./FieldError";
import LevelBadge from "./LevelBadge";
import TimeSelect from "./TimeSelect";
import { AddFab, FilterToggle, SummaryCard, SummaryStrip } from "./ListParts";

const weekDays = WEEK_DAYS_FROM_SATURDAY;

const emptyForm = {
    /** null = our automatic name; text = written by the teacher */
    name: null as string | null,
    language: "English",
    level: "A1",
    type: "private" as ClassType,
    location: "online" as ClassLocation,
    meetingLink: "",
    address: "",
    book: "",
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

/** The last time a class can end (see TimeSelect). */
const LAST_TIME = 23 * 60 + 55;

/** Minutes since midnight → "21:05". */
const format = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export default function ClassesPageContent() {
    const t = useTranslations("Classes");
    const tWeek = useTranslations("StudentProfile.weekdays");
    const locale = useLocale();
    const num = (value: number) => value.toLocaleString(locale === "fa" ? "fa-IR" : "en-US");
    const { students, classes, isLoaded } = useAppData();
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
    const suggestions = autoNames(form);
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
    const canSave = !daysMissing && !hasInvalidTime && conflicts.length === 0;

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

            return {
                ...prev,
                schedule: exists
                    ? prev.schedule.filter((item) => item.day !== day)
                    : [...prev.schedule, { day, start: "10:00", end: "11:00" }],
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

    function updateTime(index: number, field: "start" | "end", value: string) {
        setForm((prev) => ({
            ...prev,
            schedule: prev.schedule.map((item, itemIndex) => {
                if (itemIndex !== index) return item;
                const next = { ...item, [field]: value };
                const length = timeToMinutes(item.end) - timeToMinutes(item.start);
                // Starting later than the old end: the end moves along, so the class stays as long
                if (field === "start" && length > 0 && timeToMinutes(next.end) <= timeToMinutes(value)) {
                    next.end = format(Math.min(timeToMinutes(value) + length, LAST_TIME));
                }
                return next;
            }),
        }));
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
        setIsModalOpen(true);
    }

    function openEditClass(item: TeachingClass) {
        setEditingClassId(item.id);
        setShowErrors(false);
        setForm({
            // Still the name we gave it: keep it following the details
            name: autoNames(item).includes(item.name) ? null : item.name,
            language: item.language,
            level: item.level,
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

            // A private class has exactly one student
            return {
                ...prev,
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
            language: form.language,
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
                        className={item.status === "active" ? "text-emerald-600" : "text-red-600"}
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
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                        >
                            <option value="all">{t("allTypes")}</option>
                            <option value="private">{t("private")}</option>
                            <option value="group">{t("group")}</option>
                        </select>

                        <select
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
                        <p className="font-semibold text-navy">{t("noClasses")}</p>
                        <p className="mt-2 text-sm text-slate-400">{t("noClassesDescription")}</p>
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
                                            {item.language} · {item.level} · {t(item.type)} · {t(item.location)}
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
                                            <p className="text-sm text-slate-600">{item.language}</p>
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
                <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <div className="anim-pop my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-navy">
                                    {editingClassId !== null ? t("editClass") : t("addClass")}
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">{t("formSubtitle")}</p>
                                <p className="mt-1 text-xs text-slate-400">
                                    <span className="text-red-500">*</span> {t("requiredLegend")}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeClassModal}
                                aria-label={t("close")}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveClass} noValidate className="space-y-5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <FormField label={t("language")} mark="required">
                                    <select
                                        value={form.language}
                                        onChange={(e) => setForm({ ...form, language: e.target.value })}
                                        className="form-select"
                                    >
                                        {LANGUAGES.map((language) => (
                                            <option key={language}>{language}</option>
                                        ))}
                                    </select>
                                </FormField>

                                <FormField label={t("level")} mark="required">
                                    <select
                                        value={form.level}
                                        onChange={(e) => setForm({ ...form, level: e.target.value })}
                                        className="form-select"
                                    >
                                        {LEVELS.map((level) => (
                                            <option key={level}>{level}</option>
                                        ))}
                                    </select>
                                </FormField>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <FormField label={t("type")} mark="required">
                                    <select
                                        value={form.type}
                                        onChange={(e) => {
                                            const type = e.target.value as ClassType;
                                            setForm((prev) => ({
                                                ...prev,
                                                type,
                                                studentIds: type === "private" ? prev.studentIds.slice(0, 1) : prev.studentIds,
                                            }));
                                        }}
                                        className="form-select"
                                    >
                                        <option value="private">{t("private")}</option>
                                        <option value="group">{t("group")}</option>
                                    </select>
                                </FormField>

                                <FormField label={t("location")} mark="required">
                                    <select
                                        value={form.location}
                                        onChange={(e) => setForm({ ...form, location: e.target.value as ClassLocation })}
                                        className="form-select"
                                    >
                                        <option value="online">{t("online")}</option>
                                        <option value="inPerson">{t("inPerson")}</option>
                                    </select>
                                </FormField>
                            </div>

                            {form.location === "online" ? (
                                <FormField label={t("meetingLink")} mark="optional">
                                    <input
                                        type="text"
                                        inputMode="url"
                                        dir="ltr"
                                        value={form.meetingLink}
                                        onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                                        placeholder="https://meet.google.com/..."
                                        className="form-select"
                                    />
                                    <p className="mt-1.5 text-xs text-slate-500">{t("meetingLinkHint")}</p>
                                </FormField>
                            ) : (
                                <FormField label={t("address")} mark="optional">
                                    <textarea
                                        rows={2}
                                        value={form.address}
                                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                                        placeholder={t("addressPlaceholder")}
                                        className="form-select"
                                    />
                                </FormField>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="sm:col-span-2">
                                    <FormField label={t("book")} mark="optional">
                                        <input
                                            value={form.book}
                                            onChange={(e) => setForm({ ...form, book: e.target.value })}
                                            placeholder={t("bookPlaceholder")}
                                            className="form-select"
                                        />
                                    </FormField>
                                </div>
                                <FormField label={t("lastPage")} mark="optional">
                                    <input
                                        inputMode="numeric"
                                        value={form.lastPage}
                                        onChange={(e) => setForm({ ...form, lastPage: e.target.value })}
                                        placeholder={localDigits("40", locale)}
                                        className="form-select"
                                    />
                                </FormField>
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-navy">
                                    <FieldLabel label={t("studentName")} mark="optional" />
                                </label>
                                {form.type === "private" && (
                                    <p className="mb-2 text-xs text-slate-500">{t("privateHint")}</p>
                                )}

                                {availableStudents.length === 0 ? (
                                    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                                        {t("noAvailableStudents")}
                                    </p>
                                ) : (
                                    <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-line p-3">
                                        {availableStudents.map((student) => (
                                            <label
                                                key={student.id}
                                                className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-slate-50"
                                            >
                                                <input
                                                    type={form.type === "private" ? "radio" : "checkbox"}
                                                    name="class-students"
                                                    checked={form.studentIds.includes(student.id)}
                                                    onChange={() => toggleStudent(student.id)}
                                                    onClick={() => {
                                                        // Let a chosen radio be unselected again
                                                        if (form.type === "private" && form.studentIds.includes(student.id)) {
                                                            toggleStudent(student.id);
                                                        }
                                                    }}
                                                    className="h-4 w-4 accent-navy"
                                                />
                                                <div className="flex-1">
                                                    <p className="text-sm font-semibold text-navy">{student.name}</p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {student.language} · {student.level}
                                                    </p>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="mb-3 block text-sm font-medium text-navy">
                                    <FieldLabel label={t("weeklyDays")} mark="required" />
                                </label>

                                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                                    {weekDays.map((day) => {
                                        const selected = form.schedule.some((item) => item.day === day);

                                        return (
                                            <button
                                                key={day}
                                                type="button"
                                                onClick={() => toggleDay(day)}
                                                aria-pressed={selected}
                                                data-invalid={showErrors && daysMissing}
                                                className={`rounded-lg border px-2 py-3 text-xs font-medium transition ${selected
                                                    ? "border-navy bg-navy text-white"
                                                    : showErrors && daysMissing
                                                    ? "border-red-500 text-red-700 hover:bg-red-50"
                                                    : "border-line text-slate-600 hover:bg-slate-50"
                                                    }`}
                                            >
                                                {t(`weekdays.${day}`)}
                                            </button>
                                        );
                                    })}
                                </div>

                                {daysMissing &&
                                    (showErrors ? (
                                        <FieldError>{t("selectAtLeastOneDay")}</FieldError>
                                    ) : (
                                        <p className="mt-2 text-xs text-slate-500">{t("selectAtLeastOneDay")}</p>
                                    ))}
                            </div>

                            {scheduleByDay.length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-semibold text-navy">{t("schedule")}</h3>

                                    {scheduleByDay.map(({ day, slots }) => (
                                        <div key={day} className="rounded-xl border border-line p-4">
                                            <div className="mb-3 flex items-center justify-between">
                                                <span className="text-sm font-semibold text-navy">
                                                    {t(`weekdays.${day}`)}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleDay(day)}
                                                    className="text-xs text-red-500 hover:text-red-700"
                                                >
                                                    {t("removeDay")}
                                                </button>
                                            </div>

                                            <div className="space-y-3">
                                                {slots.map(({ item, index }) => (
                                                    <div key={index} className="flex items-end gap-3">
                                                        <div className="grid flex-1 grid-cols-2 gap-3">
                                                            <TimeSelect
                                                                label={t("startTime")}
                                                                value={item.start}
                                                                onChange={(value) => updateTime(index, "start", value)}
                                                                invalid={isWrongSlot(item)}
                                                            />
                                                            <TimeSelect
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
                                                                className="mb-1 rounded-lg p-2.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                                            >
                                                                <X size={18} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => addTime(day)}
                                                className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline"
                                            >
                                                <Plus size={14} />
                                                {t("addTime")}
                                            </button>
                                        </div>
                                    ))}
                                </div>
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
                                                    day: t(`weekdays.${conflict.day}`),
                                                    start: localDigits(conflict.start, locale),
                                                    end: localDigits(conflict.end, locale),
                                                })}
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}

                            {showErrors && !canSave && (
                                <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
                                    <AlertTriangle size={16} className="shrink-0" />
                                    {t("fixErrors")}
                                </p>
                            )}

                            <div className="flex gap-3 pt-2">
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
            className={`rounded-lg p-2 text-slate-400 transition ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-slate-100 hover:text-navy"}`}
        >
            {children}
        </button>
    );
}


/** A labelled field; `mark` adds a red * (must fill) or a grey "(optional)". */
function FormField({
    label,
    mark,
    children,
}: {
    label: string;
    mark?: "required" | "optional";
    children: React.ReactNode;
}) {
    return (
        <div>
            <label className="mb-2 block text-sm font-medium text-navy">
                <FieldLabel label={label} mark={mark} />
            </label>
            {children}
        </div>
    );
}

function FieldLabel({ label, mark }: { label: string; mark?: "required" | "optional" }) {
    const t = useTranslations("Classes");
    return (
        <>
            {label}
            {mark === "required" && (
                <span className="ms-1 text-red-500" aria-hidden>
                    *
                </span>
            )}
            {mark === "optional" && <span className="ms-1.5 text-xs font-normal text-slate-400">{t("optional")}</span>}
        </>
    );
}
