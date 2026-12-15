import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/metadata";
import { SITE } from "@/lib/site";

/** The public pages, each with its other-language twin. */
export default function sitemap(): MetadataRoute.Sitemap {
    const pages = [
        { path: "", priority: 1, changeFrequency: "weekly" as const },
        { path: "/register", priority: 0.8, changeFrequency: "monthly" as const },
        { path: "/contact", priority: 0.5, changeFrequency: "monthly" as const },
        { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const, updated: SITE.legalUpdated },
        { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const, updated: SITE.legalUpdated },
    ];

    return pages.flatMap((page) =>
        routing.locales.map((locale) => ({
            url: `${SITE_URL}/${locale}${page.path}`,
            lastModified: page.updated,
            changeFrequency: page.changeFrequency,
            priority: page.priority,
            alternates: {
                languages: Object.fromEntries(
                    routing.locales.map((other) => [other, `${SITE_URL}/${other}${page.path}`])
                ),
            },
        }))
    );
}
