"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import LevelBadge from "./LevelBadge";
import type { ClassType, Student, TeachingClass } from "@/lib/storage";

/**
 * Chooses the students of a class. Students without a class come first; the
 * ones already in another active class are at the bottom, light green, with
 * the name of that class. They can still be chosen.
 */
export default function ClassStudentPicker({
    students,
    classes,
    classId,
    type,
    selectedIds,
    onToggle,
}: {
    students: Student[];
    classes: TeachingClass[];
    /** The class being edited, or null for a new one */
    classId: number | null;
    type: ClassType;
    selectedIds: number[];
    onToggle: (studentId: number) => void;
}) {
    const t = useTranslations("Classes");
    const [search, setSearch] = useState("");

    // The order doesn't change while choosing, so rows never jump under the finger
    const members = classes.find((item) => item.id === classId)?.studentIds ?? [];
    const rows = students.map((student) => ({
        student,
        otherClasses: classes
            .filter((item) => item.id !== classId && item.status === "active" && item.studentIds.includes(student.id))
            .map((item) => item.name),
    }));

    const query = search.trim().toLowerCase();
    const found = rows.filter(({ student }) => student.name.toLowerCase().includes(query));
    const isMember = (row: (typeof rows)[number]) => members.includes(row.student.id);
    const groups = [
        { key: "members", title: t("thisClassStudents"), rows: found.filter(isMember) },
        {
            key: "free",
            title: t("freeStudents"),
            rows: found.filter((row) => !isMember(row) && row.otherClasses.length === 0),
        },
        {
            key: "busy",
            title: t("busyStudents"),
            rows: found.filter((row) => !isMember(row) && row.otherClasses.length > 0),
        },
    ].filter((group) => group.rows.length > 0);

    const selected = selectedIds.flatMap((id) => students.find((student) => student.id === id) ?? []);

    if (students.length === 0) {
        return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">{t("noAvailableStudents")}</p>;
    }

    return (
        <div>
            {selected.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                    {selected.map((student) => (
                        <button
                            key={student.id}
                            type="button"
                            onClick={() => onToggle(student.id)}
                            aria-label={t("removeStudent", { name: student.name })}
                            className="flex items-center gap-1.5 rounded-full bg-navy py-1.5 pe-2.5 ps-3 text-xs font-semibold text-white transition hover:bg-navy-2"
                        >
                            {student.name}
                            <X size={13} />
                        </button>
                    ))}
                </div>
            )}

            <div className="overflow-hidden rounded-xl border border-line">
                {students.length > 5 && (
                    <div className="relative border-b border-line">
                        <Search size={16} className="pointer-events-none absolute inset-y-0 start-3 my-auto text-slate-400" />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => {
                                // Enter here looks for a student; it must not save the class
                                if (event.key === "Enter") event.preventDefault();
                            }}
                            aria-label={t("searchStudent")}
                            placeholder={t("searchStudent")}
                            className="w-full bg-transparent py-3 pe-3 ps-10 text-sm outline-none"
                        />
                    </div>
                )}

                <div className="max-h-60 overflow-y-auto">
                    {groups.length === 0 && (
                        <p className="p-4 text-center text-sm text-slate-500">{t("studentNotFound")}</p>
                    )}
                    {groups.map((group) => (
                        <div key={group.key} role="group" aria-label={group.title}>
                            <p
                                className={`border-b border-line px-3 py-2 text-xs font-semibold ${
                                    group.key === "busy" ? "bg-emerald-50 text-emerald-800" : "bg-canvas text-slate-500"
                                }`}
                            >
                                {group.title}
                            </p>
                            {group.rows.map(({ student, otherClasses }) => {
                                const checked = selectedIds.includes(student.id);
                                return (
                                    <label
                                        key={student.id}
                                        className={`flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2.5 transition last:border-b-0 ${
                                            otherClasses.length > 0 ? "bg-emerald-50 hover:bg-emerald-100" : "hover:bg-slate-50"
                                        }`}
                                    >
                                        <input
                                            type={type === "private" ? "radio" : "checkbox"}
                                            name="class-students"
                                            checked={checked}
                                            onChange={() => onToggle(student.id)}
                                            onClick={() => {
                                                // Let a chosen radio be unselected again
                                                if (type === "private" && checked) onToggle(student.id);
                                            }}
                                            className="h-4 w-4 shrink-0 accent-navy"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold text-navy">{student.name}</span>
                                            {otherClasses.length > 0 && (
                                                <span className="mt-0.5 block truncate text-xs text-emerald-800">
                                                    {t("alreadyIn", { classes: otherClasses.join("، ") })}
                                                </span>
                                            )}
                                        </span>
                                        <span className="shrink-0 text-xs text-slate-500">{student.language}</span>
                                        <LevelBadge level={student.level} className="!px-2 !py-0.5" />
                                    </label>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
