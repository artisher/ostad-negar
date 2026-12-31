"use client";

import { useTranslations } from "next-intl";
import { TEACHING_LANGUAGES } from "@/lib/storage";
import FieldError from "./FieldError";
import Segmented from "./Segmented";

/**
 * The languages to offer in a form: the ones this teacher teaches, or all of
 * them for accounts that never said. `saved` is what an existing class or
 * student already has, so opening an old one never changes it.
 */
export function languageChoices(taught: string[] | undefined, saved?: string) {
    const choices = taught?.length ? taught : TEACHING_LANGUAGES;
    return saved && !choices.includes(saved) ? [...choices, saved] : choices;
}

/** With one language there is nothing to ask; with more, "" until the teacher picks one. */
export const chosenLanguage = (value: string, choices: string[]) => value || (choices.length === 1 ? choices[0] : "");

/** More than three don't fit next to each other. */
export const isLongList = (choices: string[]) => choices.length > 3;

/** A language's name in the language of the page ("انگلیسی" for English). */
export function useLanguageName() {
    const t = useTranslations("Languages");
    return (language: string) => (t.has(language) ? t(language) : language);
}

export default function LanguageField({
    label,
    choices,
    value,
    onChange,
    showError,
    star = false,
}: {
    label: string;
    choices: string[];
    value: string;
    onChange: (language: string) => void;
    showError: boolean;
    /** Marks it as required, in forms that mark their required fields */
    star?: boolean;
}) {
    const t = useTranslations("Languages");
    const name = useLanguageName();
    if (choices.length === 1) return null;

    const invalid = showError && !value;

    return (
        <div data-invalid={invalid}>
            <p className="mb-2 text-sm font-medium text-navy">
                {label} {star && <span className="text-red-500" aria-hidden>*</span>}
            </p>
            {isLongList(choices) ? (
                <select
                    aria-label={label}
                    aria-invalid={invalid}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="form-select"
                >
                    <option value="" disabled>{t("choose")}</option>
                    {choices.map((language) => (
                        <option key={language} value={language}>{name(language)}</option>
                    ))}
                </select>
            ) : (
                <Segmented
                    label={label}
                    value={value}
                    onChange={onChange}
                    options={choices.map((language) => ({ value: language, label: name(language) }))}
                />
            )}
            <FieldError>{invalid && t("required")}</FieldError>
        </div>
    );
}
