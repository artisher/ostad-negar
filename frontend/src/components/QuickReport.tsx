"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { getDuration, lastPageOf, loadLessons, parseLocalDate, saveLesson, showSuccess, type Session } from "@/lib/storage";
import { useAppData } from "@/lib/useAppData";
import ModalPortal from "./ModalPortal";
import { localDigits } from "@/lib/site";

/**
 * The quick "class is over" form: the page reached, the homework and an optional note.
 * The page starts at where the class was last time, so often one tap is enough.
 */
export default function QuickReport({ session, onClose }: { session: Session; onClose: () => void }) {
    const t = useTranslations("Session");
    const locale = useLocale();
    const { classes } = useAppData();
    const teachingClass = classes.find((item) => item.id === session.classId);

    const current = loadLessons(session.classId).find((lesson) => lesson.date === session.date);
    const [lastPage, setLastPage] = useState(() =>
        localDigits(current?.lastPage || lastPageOf(session.classId, session.date), locale)
    );
    const [homework, setHomework] = useState(current?.homework ?? "");
    const [note, setNote] = useState(current?.topic ?? "");
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    if (!teachingClass) return null;

    const dateLabel = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
    }).format(parseLocalDate(session.date));

    async function save(event: React.FormEvent) {
        event.preventDefault();
        if (isSaving) return;
        setIsSaving(true);
        const saved = await saveLesson(session.classId, session.date, {
            duration: getDuration(session.start, session.end),
            topic: note.trim(),
            homework: homework.trim(),
            // Persian digits typed on a phone keyboard are saved as 0-9
            lastPage: lastPage.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))),
        });
        setIsSaving(false);
        if (saved) {
            showSuccess("lessonSaved");
            onClose();
        }
    }

    return (
        <ModalPortal>
            <div
                className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
                onClick={onClose}
            >
                <form
                    role="dialog"
                    aria-modal="true"
                    aria-label={t("quickTitle", { name: teachingClass.name })}
                    onSubmit={save}
                    onClick={(event) => event.stopPropagation()}
                    className="anim-sheet max-h-[92vh] w-full max-w-md overflow-y-auto space-y-4 rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-navy">{t("quickTitle", { name: teachingClass.name })}</h2>
                            <p className="mt-1 text-sm text-slate-500">
                                {dateLabel} · <span dir="ltr">{localDigits(`${session.start}–${session.end}`, locale)}</span>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t("close")}
                            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <label className="block">
                        <span className="mb-2 block text-sm font-medium text-navy">{t("lastPageInput")}</span>
                        <input
                            autoFocus
                            value={lastPage}
                            onChange={(event) => setLastPage(event.target.value)}
                            onFocus={(event) => event.target.select()}
                            inputMode="numeric"
                            placeholder={localDigits("40", locale)}
                            className="w-full rounded-xl border border-edge p-3 text-lg font-bold outline-none focus:border-navy"
                        />
                    </label>

                    <label className="block">
                        <span className="mb-2 block text-sm font-medium text-navy">
                            {t("nextHomework")} <span className="font-normal text-slate-400">{t("optional")}</span>
                        </span>
                        <textarea
                            value={homework}
                            onChange={(event) => setHomework(event.target.value)}
                            rows={2}
                            placeholder={t("nextHomeworkPlaceholder")}
                            className="w-full rounded-xl border border-edge p-3 text-base outline-none focus:border-navy"
                        />
                    </label>

                    <label className="block">
                        <span className="mb-2 block text-sm font-medium text-navy">
                            {t("sessionNote")} <span className="font-normal text-slate-400">{t("optional")}</span>
                        </span>
                        <textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            rows={2}
                            maxLength={2000}
                            placeholder={t("sessionNotePlaceholder")}
                            className="w-full rounded-xl border border-edge p-3 text-base outline-none focus:border-navy"
                        />
                        <span className="mt-1 block text-xs text-slate-500">{t("sessionNoteHint")}</span>
                    </label>

                    <button
                        type="submit"
                        disabled={isSaving}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-mint py-3.5 text-base font-bold text-on-mint transition hover:bg-mint-2 disabled:opacity-50"
                    >
                        <Check size={20} />
                        {t("quickSave")}
                    </button>
                </form>
            </div>
        </ModalPortal>
    );
}
