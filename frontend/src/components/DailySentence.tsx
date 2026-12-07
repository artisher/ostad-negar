"use client";

import { useLocale, useTranslations } from "next-intl";
import { Quote } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAppData } from "@/lib/useAppData";
import { TEACHING_LANGUAGES } from "@/lib/storage";
import { isRtlLanguage, sentenceForDay } from "@/lib/dailySentences";
import { LanguageBadge } from "./LanguagePicker";

/**
 * A proverb or motivating line in one of the languages the teacher teaches,
 * different every day. Teachers who haven't said their languages yet get the
 * languages of their classes, or a link to choose them.
 */
export default function DailySentence({ today }: { today: Date }) {
    const t = useTranslations("Daily");
    const tLanguages = useTranslations("Languages");
    const locale = useLocale();
    const { user, classes } = useAppData();

    const fromClasses = [...new Set(classes.map((item) => item.language))].filter((language) =>
        TEACHING_LANGUAGES.includes(language)
    );
    const languages = user?.languages?.length ? user.languages : fromClasses;
    const today_ = sentenceForDay(languages, today);

    if (!today_) {
        return (
            <Link
                href="/settings"
                className="anim-rise flex items-center gap-3 rounded-2xl border border-dashed border-edge bg-white p-4 text-sm text-slate-600 hover:border-navy"
            >
                <Quote size={18} className="shrink-0 text-mint" />
                {t("chooseLanguages")}
            </Link>
        );
    }

    const { language, sentence } = today_;
    // The meaning in the page's language, unless the sentence is already in it
    const meaning =
        locale === "fa" ? (language === "Persian" ? null : sentence.fa) : language === "English" ? null : sentence.en;

    return (
        <figure className="anim-rise relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-white via-white to-mint/10 p-5">
            <Quote
                aria-hidden
                size={64}
                className="anim-float pointer-events-none absolute -top-2 end-3 rotate-180 text-mint/15"
            />
            <figcaption className="relative mb-3 flex items-center gap-2 text-xs font-semibold text-mint-dark">
                <LanguageBadge language={language} className="bg-mint/15 text-mint-dark" />
                {t("title")} · {tLanguages(language)}
            </figcaption>
            <blockquote
                lang={LANG_CODES[language]}
                dir={isRtlLanguage(language) ? "rtl" : "ltr"}
                className="anim-fade relative text-lg font-bold leading-8 text-navy sm:text-xl"
                style={{ animationDelay: "200ms" }}
            >
                {isRtlLanguage(language) ? `«${sentence.text}»` : `“${sentence.text}”`}
            </blockquote>
            {(meaning || sentence.by) && (
                <p className="relative mt-2 text-sm leading-7 text-slate-500">
                    {meaning}
                    {meaning && sentence.by && " — "}
                    {sentence.by && <span className="font-medium text-slate-600">{sentence.by}</span>}
                </p>
            )}
        </figure>
    );
}

const LANG_CODES: Record<string, string> = {
    English: "en",
    German: "de",
    French: "fr",
    Spanish: "es",
    Italian: "it",
    Turkish: "tr",
    Arabic: "ar",
    Russian: "ru",
    Chinese: "zh",
    Persian: "fa",
};
