import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/metadata";

/** Search engines may read the public pages, not the API or teachers' own pages. */
export default function robots(): MetadataRoute.Robots {
    const privatePages = ["dashboard", "calendar", "students", "classes", "notes", "settings", "subscription", "admin"];
    return {
        rules: {
            userAgent: "*",
            allow: "/",
            disallow: ["/api/", ...privatePages.map((page) => `/*/${page}`)],
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
