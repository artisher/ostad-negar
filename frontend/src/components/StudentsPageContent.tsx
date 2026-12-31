"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
    LEVELS,
    addStudent,
    deleteStudent,
    setStudentStatus,
    updateStudent,
    type Student,
} from "@/lib/storage";
import { useDigits } from "@/lib/digits";
import { useAppData } from "@/lib/useAppData";
import {
    Search,
    Plus,
    SlidersHorizontal,
    UserRound,
    Phone,
    Mail,
    X,
    Pencil,
    Power,
    Trash2,
    AlertTriangle,
} from "lucide-react";
import { confirmDialog } from "./ConfirmDialog";
import FieldError, { showFirstError } from "./FieldError";
import LanguageField, { chosenLanguage, isLongList, languageChoices, useLanguageName } from "./LanguageField";
import LevelBadge from "./LevelBadge";
import { isEmail, isPhone, latinDigits } from "@/lib/validate";
import { AddFab, FilterToggle, SummaryCard, SummaryStrip } from "./ListParts";

export default function StudentsPageContent() {
    const t = useTranslations("Students");
    const languageName = useLanguageName();
    const locale = useLocale();
    const digits = useDigits();
    const num = (value: number) => value.toLocaleString(locale === "fa" ? "fa-IR" : "en-US");

    // Read straight from storage, so this page never saves a stale copy
    // over changes made on another page or in another tab.
    const { user, students, classes } = useAppData();
    const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [languageFilter, setLanguageFilter] = useState("all");
    const [levelFilter, setLevelFilter] = useState("all");
    // Phones: the filter menus stay folded until asked for
    const [showFilters, setShowFilters] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    // Red marks appear once the teacher has tried to save
    const [showErrors, setShowErrors] = useState(false);

    const [newStudent, setNewStudent] = useState({
        name: "",
        phone: "",
        email: "",
        language: "",
        level: "A1",
        // Only the digits, as text while typing
        sessionFee: "",
    });

    const languages = languageChoices(
        user?.languages,
        students.find((student) => student.id === editingStudentId)?.language
    );
    const language = chosenLanguage(newStudent.language, languages);
    // The filter only lists languages that some student has
    const usedLanguages = [...new Set(students.map((student) => student.language))];

    const errors = {
        name: newStudent.name.trim() ? null : t("nameRequired"),
        phone: !newStudent.phone.trim() ? t("phoneRequired") : isPhone(newStudent.phone) ? null : t("phoneInvalid"),
        email: !newStudent.email.trim() || isEmail(newStudent.email) ? null : t("emailInvalid"),
    };
    const hasErrors = Boolean(errors.name || errors.phone || errors.email || !language);

    const filteredStudents = useMemo(() => {
        const query = search.trim().toLowerCase();

        return students.filter((student) => {
            const matchesSearch =
                !query ||
                student.name.toLowerCase().includes(query) ||
                student.phone.replace(/\s/g, "").includes(query.replace(/\s/g, "")) ||
                student.email.toLowerCase().includes(query);

            const matchesLanguage =
                languageFilter === "all" ||
                student.language === languageFilter;

            const matchesLevel =
                levelFilter === "all" || student.level === levelFilter;

            return matchesSearch && matchesLanguage && matchesLevel;
        });
    }, [students, search, languageFilter, levelFilter]);


    function openEditStudent(student: Student) {
        setEditingStudentId(student.id);
        setShowErrors(false);

        setNewStudent({
            name: student.name,
            phone: student.phone,
            email: student.email,
            language: student.language,
            level: student.level,
            sessionFee: student.sessionFee === null ? "" : String(student.sessionFee),
        });

        setIsModalOpen(true);
    }

    function closeStudentModal() {
        setIsModalOpen(false);
        setEditingStudentId(null);
        setShowErrors(false);

        setNewStudent({
            name: "",
            phone: "",
            email: "",
            language: "",
            level: "A1",
            sessionFee: "",
        });
    }

    async function handleSaveStudent(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const details = {
            ...newStudent,
            language,
            name: newStudent.name.trim(),
            phone: newStudent.phone.trim(),
            email: newStudent.email.trim(),
            sessionFee: newStudent.sessionFee === "" ? null : Number(newStudent.sessionFee),
        };

        if (isSaving) return;
        if (hasErrors) {
            setShowErrors(true);
            showFirstError(e.currentTarget);
            return;
        }

        // Classes link to students by id, so a rename needs no extra work.
        setIsSaving(true);
        const saved =
            editingStudentId !== null
                ? await updateStudent(editingStudentId, details)
                : await addStudent(details);
        setIsSaving(false);

        // On failure the form stays open (the error is shown at the top)
        if (saved) closeStudentModal();
    }

    const classCount = (studentId: number) =>
        classes.filter((item) => item.studentIds.includes(studentId)).length;

    async function toggleStudentStatus(student: Student) {
        if (student.status === "active") {
            // Deactivating takes them out of their classes, so ask first if they are in any.
            if (
                classCount(student.id) > 0 &&
                !(await confirmDialog({
                    message: t("confirmDeactivate", { name: student.name }),
                    confirmLabel: t("confirmDeactivateButton"),
                }))
            ) {
                return;
            }
            void setStudentStatus(student.id, "inactive");
        } else {
            void setStudentStatus(student.id, "active");
        }
    }

    async function handleDeleteStudent(student: Student) {
        if (await confirmDialog({ message: t("confirmDelete", { name: student.name }), danger: true })) {
            void deleteStudent(student.id);
        }
    }
    function renderActions(student: Student) {
        return (
        <div className="flex items-center justify-end gap-1">
            <button
                type="button"
                onClick={() => openEditStudent(student)}
                aria-label={t("editStudent")}
                title={t("editStudent")}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
                <Pencil size={17} />
            </button>

            <button
                type="button"
                onClick={() => toggleStudentStatus(student)}
                aria-label={
                    student.status === "active"
                        ? t("deactivateStudent")
                        : t("activateStudent")
                }
                title={
                    student.status === "active"
                        ? t("deactivateStudent")
                        : t("activateStudent")
                }
                className={`rounded-lg p-2 ${student.status === "active" ? "hover:bg-slate-100" : "bg-red-50 hover:bg-red-100"}`}
            >
                <Power
                    size={17}
                    className={
                        student.status === "active"
                            ? "text-emerald-600"
                            : "text-red-700"
                    }
                />
            </button>

            <button
                type="button"
                onClick={() => handleDeleteStudent(student)}
                aria-label={t("deleteStudent")}
                title={t("deleteStudent")}
                className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
            >
                <Trash2 size={17} />
            </button>
        </div>
        );
    }

    return (
        <div className="space-y-4 sm:space-y-7">
            {/* Page Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-navy">
                        {t("title")}
                    </h1>
                    <p className="mt-2 hidden text-sm text-slate-500 sm:block">
                        {t("subtitle")}
                    </p>
                </div>

                <button
                    onClick={() => {
                        closeStudentModal();
                        setIsModalOpen(true);
                    }}
                    className="hidden items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-2 sm:flex"
                >
                    <Plus size={18} />
                    {t("addStudent")}
                </button>
            </div>

            <AddFab
                label={t("addStudent")}
                onClick={() => {
                    closeStudentModal();
                    setIsModalOpen(true);
                }}
            />

            {/* Summary */}
            <SummaryStrip>
                <SummaryCard
                    title={t("totalStudents")}
                    value={num(students.length)}
                    icon={<UserRound size={14} />}
                />
                <SummaryCard
                    title={t("activeStudents")}
                    value={num(students.filter((s) => s.status === "active").length)}
                    icon={<UserRound size={14} />}
                />
                <SummaryCard
                    title={t("inactiveStudents")}
                    value={num(students.filter((s) => s.status === "inactive").length)}
                    icon={<UserRound size={14} />}
                />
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
                            className="w-full rounded-xl border border-line bg-mist py-3 pe-4 ps-11 text-sm outline-none transition focus:border-navy"
                        />
                    </div>
                    <FilterToggle
                        open={showFilters}
                        onToggle={() => setShowFilters((open) => !open)}
                        active={languageFilter !== "all" || levelFilter !== "all"}
                    />
                    </div>

                    <div className={`${showFilters ? "anim-drop grid" : "hidden"} grid-cols-2 gap-3 sm:flex sm:flex-row`}>
                        <div className="flex items-center gap-2 rounded-xl border border-line px-3">
                            <SlidersHorizontal size={16} className="text-slate-400" />
                            <select
                                aria-label={t("language")}
                                value={languageFilter}
                                onChange={(e) => setLanguageFilter(e.target.value)}
                                className="min-w-0 flex-1 bg-transparent py-3 text-sm text-navy outline-none sm:min-w-28"
                            >
                                <option value="all">{t("allLanguages")}</option>
                                {usedLanguages.map((language) => (
                                    <option key={language} value={language}>{languageName(language)}</option>
                                ))}
                            </select>
                        </div>

                        <select
                            aria-label={t("level")}
                            value={levelFilter}
                            onChange={(e) => setLevelFilter(e.target.value)}
                            className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                        >
                            <option value="all">{t("allLevels")}</option>
                            {LEVELS.map((level) => (
                                <option key={level} value={level}>
                                    {level}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Students Table */}
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="font-bold text-navy">
                        {t("studentList")}
                    </h2>
                    <span className="text-xs text-slate-400">
                        {num(filteredStudents.length)} {t("studentsFound")}
                    </span>
                </div>

                {filteredStudents.length === 0 ? (
                    <div className="px-5 py-16 text-center">
                        <UserRound className="mx-auto mb-3 text-slate-300" size={34} />
                        <p className="font-semibold text-navy">
                            {t(students.length === 0 ? "firstStudent" : "noStudents")}
                        </p>
                        <p className="mt-2 text-sm text-slate-400">
                            {t(students.length === 0 ? "firstStudentDescription" : "noStudentsDescription")}
                        </p>
                    </div>
                ) : (
                    <>
                    {/* Phones: one card per student */}
                    <ul className="anim-stagger divide-y divide-line md:hidden">
                        {filteredStudents.map((student, index) => (
                            <li key={student.id} className="flex items-center gap-2.5 px-4 py-3.5">
                                <span className="w-5 shrink-0 text-center text-xs font-bold text-slate-400">{num(index + 1)}</span>
                                <Link href={`/students/${student.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-sm font-bold text-navy">
                                        {student.name.charAt(0)}
                                        <span
                                            className={`absolute bottom-0 end-0 h-3 w-3 rounded-full ring-2 ring-white ${student.status === "active" ? "bg-emerald-500" : "bg-red-500"}`}
                                        />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-semibold text-navy">{student.name}</span>
                                        <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                                            <LevelBadge level={student.level} className="!px-2 !py-0.5" />
                                            {languageName(student.language)}
                                        </span>
                                        {student.phone && (
                                            <span dir="ltr" className="mt-1 block truncate text-xs text-slate-500 rtl:text-right">
                                                {digits(student.phone)}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                                {renderActions(student)}
                            </li>
                        ))}
                    </ul>

                    <div className="hidden overflow-x-auto md:block">
                        <table className="w-full min-w-[720px] text-start">
                            <thead className="bg-mist text-xs text-slate-500">
                                <tr>
                                    <th className="w-14 py-4 pe-1 ps-5 text-center font-medium">{t("row")}</th>
                                    <th className="px-3 py-4 lg:px-4 text-start font-medium">
                                        {t("student")}
                                    </th>
                                    <th className="px-3 py-4 lg:px-4 text-start font-medium">
                                        {t("phone")}
                                    </th>
                                    <th className="px-3 py-4 lg:px-4 text-start font-medium">
                                        {t("language")}
                                    </th>
                                    <th className="px-3 py-4 lg:px-4 text-start font-medium">
                                        {t("level")}
                                    </th>
                                    <th className="px-3 py-4 lg:px-4 text-start font-medium">
                                        {t("status")}
                                    </th>
                                    <th className="px-3 py-4 lg:px-4 text-end font-medium">
                                        {t("actions")}
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="anim-stagger divide-y divide-line">
                                {filteredStudents.map((student, index) => (
                                    <tr
                                        key={student.id}
                                        className="transition hover:bg-haze"
                                    >
                                        <td className="py-4 pe-1 ps-5 text-center text-sm font-bold text-slate-500">
                                            {num(index + 1)}
                                        </td>
                                        <td className="px-3 py-4 lg:px-4">
                                            <Link
                                                href={`/students/${student.id}`}
                                                className="flex items-center gap-3"
                                            >
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-soft text-sm font-bold text-navy">
                                                    {student.name.charAt(0)}
                                                </div>
                                                <span className="whitespace-nowrap text-sm font-semibold text-navy hover:underline">
                                                    {student.name}
                                                </span>
                                            </Link>
                                        </td>

                                        <td className="px-3 py-4 lg:px-4">
                                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                                <Phone size={14} />
                                                <span dir="ltr">{digits(student.phone)}</span>
                                            </div>
                                            {student.email && (
                                                <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                                                    <Mail size={12} />
                                                    <span dir="ltr">{student.email}</span>
                                                </div>
                                            )}
                                        </td>

                                        <td className="px-3 py-4 lg:px-4 text-sm text-slate-600">
                                            {languageName(student.language)}
                                        </td>

                                        <td className="px-3 py-4 lg:px-4">
                                            <LevelBadge level={student.level} className="!px-3 !py-1.5" />
                                        </td>

                                        <td className="px-3 py-4 lg:px-4">
                                            <span
                                                className={`rounded-full px-3 py-1.5 text-xs font-medium ${student.status === "active"
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-red-50 text-red-700"
                                                    }`}
                                            >
                                                {student.status === "active"
                                                    ? t("active")
                                                    : t("inactive")}
                                            </span>
                                        </td>

                                        <td className="px-3 py-4 lg:px-4">
                                            {renderActions(student)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    </>
                )}
            </div>

            {/* Add Student Modal */}
            {isModalOpen && (
                <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <div className="anim-pop my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-navy">
                                    {editingStudentId !== null
                                        ? t("editStudent")
                                        : t("addStudent")}
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    {t("formSubtitle")}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    <span className="text-red-500">*</span> {t("requiredLegend")}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeStudentModal}
                                aria-label={t("close")}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveStudent} noValidate className="space-y-4">
                            <div>
                                <label htmlFor="student-fullName" className="mb-2 block text-sm font-medium text-navy">
                                    {t("fullName")} <span className="text-red-500" aria-hidden>*</span>
                                </label>
                                <input id="student-fullName"
                                    required
                                    aria-invalid={showErrors && errors.name !== null}
                                    value={newStudent.name}
                                    onChange={(e) =>
                                        setNewStudent({ ...newStudent, name: e.target.value })
                                    }
                                    placeholder={t("namePlaceholder")}
                                    className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-navy"
                                />
                                <FieldError>{showErrors && errors.name}</FieldError>
                            </div>

                            <div>
                                <label htmlFor="student-phone" className="mb-2 block text-sm font-medium text-navy">
                                    {t("phone")} <span className="text-red-500" aria-hidden>*</span>
                                </label>
                                <input id="student-phone"
                                    required
                                    aria-invalid={showErrors && errors.phone !== null}
                                    value={newStudent.phone}
                                    onChange={(e) =>
                                        setNewStudent({ ...newStudent, phone: e.target.value })
                                    }
                                    placeholder="+98 ..."
                                    type="tel"
                                    dir="ltr"
                                    className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-navy"
                                />
                                <FieldError>{showErrors && errors.phone}</FieldError>
                            </div>

                            <div>
                                <label htmlFor="student-email" className="mb-2 block text-sm font-medium text-navy">
                                    {t("email")} <span className="text-xs font-normal text-slate-400">{t("optional")}</span>
                                </label>
                                <input id="student-email"
                                    type="email"
                                    dir="ltr"
                                    aria-invalid={showErrors && errors.email !== null}
                                    value={newStudent.email}
                                    onChange={(e) =>
                                        setNewStudent({ ...newStudent, email: e.target.value })
                                    }
                                    placeholder="name@example.com"
                                    className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none focus:border-navy"
                                />
                                <FieldError>{showErrors && errors.email}</FieldError>
                            </div>

                            <div className={`grid gap-3 ${isLongList(languages) ? "grid-cols-2" : ""}`}>
                                <LanguageField
                                    star
                                    label={t("language")}
                                    choices={languages}
                                    value={language}
                                    onChange={(value) => setNewStudent({ ...newStudent, language: value })}
                                    showError={showErrors}
                                />

                                <div>
                                    <label htmlFor="student-level" className="mb-2 block text-sm font-medium text-navy">
                                        {t("level")} <span className="text-red-500" aria-hidden>*</span>
                                    </label>
                                    <select id="student-level"
                                        value={newStudent.level}
                                        onChange={(e) =>
                                            setNewStudent({ ...newStudent, level: e.target.value })
                                        }
                                        className="w-full rounded-xl border border-line bg-white px-3 py-3 text-sm outline-none focus:border-navy"
                                    >
                                        {LEVELS.map((level) => (
                                            <option key={level} value={level}>
                                                {level}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="session-fee" className="mb-2 block text-sm font-medium text-navy">
                                    {t("sessionFee")} <span className="text-xs font-normal text-slate-400">{t("optional")}</span>
                                </label>
                                <div className="relative">
                                    <input
                                        id="session-fee"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        dir="ltr"
                                        value={newStudent.sessionFee && num(Number(newStudent.sessionFee))}
                                        onChange={(e) =>
                                            setNewStudent({
                                                ...newStudent,
                                                // Shown as 500,000 but kept as digits; at most 9 of them
                                                sessionFee: latinDigits(e.target.value)
                                                    .replace(/\D/g, "")
                                                    .replace(/^0+(?=\d)/, "")
                                                    .slice(0, 9),
                                            })
                                        }
                                        placeholder={num(500000)}
                                        className="w-full rounded-xl border border-line py-3 pl-4 pr-20 text-sm outline-none focus:border-navy"
                                    />
                                    <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-slate-500">
                                        {t("toman")}
                                    </span>
                                </div>
                            </div>

                            {showErrors && hasErrors && (
                                <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
                                    <AlertTriangle size={16} className="shrink-0" />
                                    {t("fixErrors")}
                                </p>
                            )}

                            <div className="flex gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={closeStudentModal}
                                    className="flex-1 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                                >
                                    {editingStudentId !== null
                                        ? t("updateStudent")
                                        : t("saveStudent")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

