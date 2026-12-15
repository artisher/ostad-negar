"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { NotebookPen, Pencil, Pin, PinOff, Plus, Search, Trash2, X, UserRound, BookOpen } from "lucide-react";
import { useAppData } from "@/lib/useAppData";
import { useHashTarget } from "@/lib/useHashTarget";
import { addNote, deleteNote, updateNote, type Note } from "@/lib/storage";
import { confirmDialog } from "./ConfirmDialog";
import { AddFab, FilterToggle } from "./ListParts";

const emptyForm = { title: "", body: "", studentId: "", classId: "" };

export default function NotesPageContent() {
    const t = useTranslations("Notes");
    const locale = useLocale();
    const { notes, students, classes, isLoaded } = useAppData();
    useHashTarget(isLoaded);

    const [search, setSearch] = useState("");
    const [studentFilter, setStudentFilter] = useState("all");
    const [classFilter, setClassFilter] = useState("all");
    // Phones: the filter menus stay folded until asked for
    const [showFilters, setShowFilters] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);

    const visibleNotes = useMemo(() => {
        const query = search.trim().toLowerCase();

        return notes
            .filter(
                (note) =>
                    (!query ||
                        note.title.toLowerCase().includes(query) ||
                        note.body.toLowerCase().includes(query)) &&
                    (studentFilter === "all" || String(note.studentId) === studentFilter) &&
                    (classFilter === "all" || String(note.classId) === classFilter)
            )
            .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
    }, [notes, search, studentFilter, classFilter]);

    const dateFormatter = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });

    function openNew() {
        setEditingId(null);
        setForm(emptyForm);
        setIsFormOpen(true);
    }

    function openEdit(note: Note) {
        setEditingId(note.id);
        setForm({
            title: note.title,
            body: note.body,
            studentId: note.studentId === null ? "" : String(note.studentId),
            classId: note.classId === null ? "" : String(note.classId),
        });
        setIsFormOpen(true);
    }

    function closeForm() {
        setIsFormOpen(false);
        setEditingId(null);
        setForm(emptyForm);
    }

    async function handleSave(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if ((!form.title.trim() && !form.body.trim()) || isSaving) return;

        const details = {
            // A note without a title uses the start of its text
            title: form.title.trim() || form.body.trim().split("\n")[0].slice(0, 60),
            body: form.body.trim(),
            studentId: form.studentId ? Number(form.studentId) : null,
            classId: form.classId ? Number(form.classId) : null,
        };

        setIsSaving(true);
        const saved = editingId !== null ? await updateNote(editingId, details) : await addNote(details);
        setIsSaving(false);

        if (saved) closeForm();
    }

    function togglePin(note: Note) {
        void updateNote(note.id, { pinned: !note.pinned });
    }

    async function handleDelete(note: Note) {
        if (await confirmDialog({ message: t("confirmDelete"), danger: true })) {
            void deleteNote(note.id);
        }
    }

    const studentName = (id: number | null) => students.find((student) => student.id === id)?.name;
    const className = (id: number | null) => classes.find((item) => item.id === id)?.name;

    return (
        <div className="space-y-4 sm:space-y-7">
            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                    <p className="mt-2 hidden text-sm text-slate-500 sm:block">{t("subtitle")}</p>
                </div>
                <button
                    type="button"
                    onClick={openNew}
                    className="hidden items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy-2 sm:flex"
                >
                    <Plus size={18} />
                    {t("addNote")}
                </button>
            </div>

            <AddFab label={t("addNote")} onClick={openNew} />

            {/* Filters */}
            {notes.length > 0 && (
                <div className="rounded-2xl border border-line bg-white p-3 sm:p-4">
                    <div className="flex flex-col gap-3 lg:flex-row">
                        <div className="flex flex-1 gap-2">
                        <div className="relative flex-1">
                            <Search size={18} className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder={t("searchPlaceholder")}
                                className="w-full rounded-xl border border-line bg-mist py-3 pe-4 ps-11 text-sm outline-none focus:border-navy"
                            />
                        </div>
                        <FilterToggle
                            open={showFilters}
                            onToggle={() => setShowFilters((open) => !open)}
                            active={studentFilter !== "all" || classFilter !== "all"}
                        />
                        </div>
                        <div className={`${showFilters ? "anim-drop flex" : "hidden"} flex-col gap-3 sm:flex sm:flex-row`}>
                            <select
                                value={studentFilter}
                                onChange={(event) => setStudentFilter(event.target.value)}
                                aria-label={t("student")}
                                className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                            >
                                <option value="all">{t("allStudents")}</option>
                                {students.map((student) => (
                                    <option key={student.id} value={student.id}>
                                        {student.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={classFilter}
                                onChange={(event) => setClassFilter(event.target.value)}
                                aria-label={t("class")}
                                className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-navy outline-none"
                            >
                                <option value="all">{t("allClasses")}</option>
                                {classes.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            )}

            {/* List */}
            {!isLoaded ? null : notes.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white px-5 py-16 text-center">
                    <NotebookPen className="mx-auto mb-3 text-slate-300" size={36} />
                    <p className="font-semibold text-navy">{t("empty")}</p>
                    <p className="mt-2 text-sm text-slate-400">{t("emptyDescription")}</p>
                </div>
            ) : visibleNotes.length === 0 ? (
                <p className="rounded-2xl border border-line bg-white px-5 py-10 text-center text-sm text-slate-500">
                    {t("noMatches")}
                </p>
            ) : (
                <div className="anim-stagger grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {visibleNotes.map((note) => (
                        <article
                            key={note.id}
                            id={`note-${note.id}`}
                            className={`lift search-target flex scroll-mt-24 flex-col rounded-2xl border bg-white p-5 ${note.pinned ? "border-amber-300" : "border-line"}`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h2 className="font-bold leading-7 text-navy">{note.title}</h2>
                                <div className="flex shrink-0 items-center">
                                    <NoteButton label={note.pinned ? t("unpin") : t("pin")} onClick={() => togglePin(note)}>
                                        {note.pinned ? <PinOff size={16} className="text-amber-600" /> : <Pin size={16} />}
                                    </NoteButton>
                                    <NoteButton label={t("edit")} onClick={() => openEdit(note)}>
                                        <Pencil size={16} />
                                    </NoteButton>
                                    <NoteButton label={t("delete")} onClick={() => handleDelete(note)} danger>
                                        <Trash2 size={16} />
                                    </NoteButton>
                                </div>
                            </div>

                            {note.body && (
                                <p className="mt-2 line-clamp-6 whitespace-pre-line text-sm leading-7 text-slate-600">
                                    {note.body}
                                </p>
                            )}

                            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs">
                                {studentName(note.studentId) && (
                                    <span className="flex items-center gap-1 rounded-md bg-soft px-2 py-1 text-navy">
                                        <UserRound size={12} />
                                        {studentName(note.studentId)}
                                    </span>
                                )}
                                {className(note.classId) && (
                                    <span className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                                        <BookOpen size={12} />
                                        {className(note.classId)}
                                    </span>
                                )}
                                {note.updatedAt && (
                                    <span className="text-slate-400">
                                        {t("updated", { date: dateFormatter.format(new Date(note.updatedAt)) })}
                                    </span>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* Form */}
            {isFormOpen && (
                <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <div className="anim-pop my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-navy">
                                {editingId !== null ? t("editNote") : t("addNote")}
                            </h2>
                            <button
                                type="button"
                                onClick={closeForm}
                                aria-label={t("close")}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-4">
                            <Field label={t("noteTitle")}>
                                <input
                                    value={form.title}
                                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                                    placeholder={t("noteTitlePlaceholder")}
                                    className="form-select"
                                />
                            </Field>

                            <Field label={t("noteBody")}>
                                <textarea
                                    rows={6}
                                    value={form.body}
                                    onChange={(event) => setForm({ ...form, body: event.target.value })}
                                    placeholder={t("noteBodyPlaceholder")}
                                    className="form-select"
                                />
                            </Field>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Field label={t("student")}>
                                    <select
                                        value={form.studentId}
                                        onChange={(event) => setForm({ ...form, studentId: event.target.value })}
                                        className="form-select"
                                    >
                                        <option value="">{t("none")}</option>
                                        {students.map((student) => (
                                            <option key={student.id} value={student.id}>
                                                {student.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label={t("class")}>
                                    <select
                                        value={form.classId}
                                        onChange={(event) => setForm({ ...form, classId: event.target.value })}
                                        className="form-select"
                                    >
                                        <option value="">{t("none")}</option>
                                        {classes.map((item) => (
                                            <option key={item.id} value={item.id}>
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={closeForm}
                                    className="flex-1 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    type="submit"
                                    disabled={(!form.title.trim() && !form.body.trim()) || isSaving}
                                    className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {t("save")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function NoteButton({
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
            aria-label={label}
            title={label}
            className={`rounded-lg p-1.5 text-slate-400 transition ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-slate-100 hover:text-navy"}`}
        >
            {children}
        </button>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-medium text-navy">{label}</label>
            {children}
        </div>
    );
}
