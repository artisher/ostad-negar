"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Switches between Persian and English and stays on the same page. */
export default function LanguageSwitcher({ className = "" }: { className?: string }) {
    const t = useTranslations("Common");
    const locale = useLocale();
    const pathname = usePathname();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function switchLanguage() {
        const nextLocale = locale === "fa" ? "en" : "fa";
        startTransition(() => {
            router.replace(pathname, { locale: nextLocale });
        });
    }

    return (
        <button
            type="button"
            onClick={switchLanguage}
            disabled={isPending}
            aria-label={t("languageLabel")}
            title={t("languageLabel")}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:opacity-50 ${className}`}
        >
            <Languages size={18} />
            <span>{t("language")}</span>
        </button>
    );
}
