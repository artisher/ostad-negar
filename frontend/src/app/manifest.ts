import type { MetadataRoute } from "next";

/** Lets teachers add OstadNegar to their phone's home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
    return {
        id: "/fa/dashboard",
        name: "استادنگار",
        short_name: "استادنگار",
        description: "دستیار هوشمند مدرس‌ها: کلاس‌ها، دانشجوها و گزارش جلسه‌ها در یک جا.",
        lang: "fa",
        dir: "rtl",
        start_url: "/fa/dashboard",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#F1F5F9",
        theme_color: "#0B1F3B",
        icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
            { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
            { name: "تقویم", url: "/fa/calendar" },
            { name: "دانشجویان", url: "/fa/students" },
            { name: "یادداشت‌ها", url: "/fa/notes" },
        ],
    };
}
