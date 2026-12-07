"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { TEACHING_LANGUAGES } from "@/lib/storage";

/** Short codes shown in a small badge (flag emojis don't show on Windows). */
export const LANGUAGE_CODES: Record<string, string> = {
    English: "EN",
    German: "DE",
    French: "FR",
    Spanish: "ES",
    Italian: "IT",
    Turkish: "TR",
    Arabic: "AR",
    Russian: "RU",
    Chinese: "ZH",
    Persian: "FA",
};

export function LanguageBadge({ language, className = "" }: { language: string; className?: string }) {
    return (
        <span
            aria-hidden
            className={`inline-flex h-5 min-w-7 items-center justify-center rounded-md px-1 text-[10px] font-bold tracking-wide ${className}`}
            dir="ltr"
        >
            {LANGUAGE_CODES[language]}
        </span>
    );
}

/** Tappable chips to choose one or more languages the teacher teaches. */
export default function LanguagePicker({
    value,
    onChange,
    labelledBy,
}: {
    value: string[];
    onChange: (languages: string[]) => void;
    labelledBy?: string;
}) {
    const t = useTranslations("Languages");

    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
            {TEACHING_LANGUAGES.map((language) => {
                const chosen = value.includes(language);
                return (
                    <button
                        key={language}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() =>
                            onChange(chosen ? value.filter((item) => item !== language) : [...value, language])
                        }
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition ${chosen ? "border-navy bg-navy font-semibold text-white" : "border-edge bg-white text-slate-600 hover:border-navy"}`}
                    >
                        {chosen ? (
                            <Check size={15} strokeWidth={3} className="anim-check" />
                        ) : (
                            <LanguageBadge language={language} className="bg-soft text-navy" />
                        )}
                        {t(language)}
                    </button>
                );
            })}
        </div>
    );
}
