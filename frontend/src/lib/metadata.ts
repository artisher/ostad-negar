import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SITE } from "./site";

export const SITE_URL = `https://${SITE.domain}`;

type PageKey =
    | "login"
    | "register"
    | "forgotPassword"
    | "dashboard"
    | "calendar"
    | "students"
    | "student"
    | "classes"
    | "notes"
    | "settings"
    | "subscription"
    | "admin"
    | "adminTeacher";

type Params = { params: Promise<{ locale: string }> };

/** The tab title of a page, e.g. "دانشجوها | استادنگار". */
export function titleOf(key: PageKey) {
    return async ({ params }: Params): Promise<Metadata> => {
        const { locale } = await params;
        const t = await getTranslations({ locale, namespace: "Meta.pages" });
        return { title: t(key) };
    };
}

/** The same for login, sign-up and password pages, which search engines also show. */
export function publicMetaOf(key: "login" | "register" | "forgotPassword", path: string) {
    return async ({ params }: Params): Promise<Metadata> => {
        const { locale } = await params;
        const t = await getTranslations({ locale, namespace: "Meta" });
        return {
            title: t(`pages.${key}`),
            description: t(`${key}Description`),
            alternates: alternatesOf(locale, path),
        };
    };
}

/**
 * The page's own address and its other-language twin, so search engines show
 * the right language and don't count /fa and /en as copies. `path` is the
 * address without the language, e.g. "" or "/terms".
 */
export function alternatesOf(locale: string, path: string): Metadata["alternates"] {
    return {
        canonical: `/${locale}${path}`,
        languages: {
            ...Object.fromEntries(routing.locales.map((other) => [other, `/${other}${path}`])),
            "x-default": `/${routing.defaultLocale}${path}`,
        },
    };
}
