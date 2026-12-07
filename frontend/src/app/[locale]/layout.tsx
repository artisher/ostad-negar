import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import Script from "next/script";
import { routing } from "@/i18n/routing";
import ServiceWorker from "@/components/ServiceWorker";
import "../globals.css";

export const metadata: Metadata = {
    title: {
        default: "OstadNegar",
        template: "%s | OstadNegar",
    },
    description: "Your smart teaching assistant.",
    appleWebApp: { capable: true, title: "استادنگار", statusBarStyle: "default" },
};

export const viewport: Viewport = {
    themeColor: "#0B1F3B",
    // Lets the bottom bar sit above the iPhone home indicator
    viewportFit: "cover",
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("ostadnegar-theme");document.documentElement.classList.toggle("dark",t==="dark"||(t==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches))}catch(e){}`;

export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }));
}

// This is the root layout, so <html> gets the right language and direction
// for every page (Persian pages are lang="fa" dir="rtl").
export default async function LocaleLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;

    if (!hasLocale(routing.locales, locale)) {
        notFound();
    }

    setRequestLocale(locale);

    const messages = await getMessages({ locale });

    return (
        // suppressHydrationWarning: the theme script below adds "dark" before React loads
        <html lang={locale} dir={locale === "fa" ? "rtl" : "ltr"} suppressHydrationWarning>
            <body>
                {/* Sets dark mode before the first paint, so the page never flashes white */}
                <Script id="theme" strategy="beforeInteractive">
                    {THEME_SCRIPT}
                </Script>
                <NextIntlClientProvider locale={locale} messages={messages}>
                    {children}
                </NextIntlClientProvider>
                <ServiceWorker />
            </body>
        </html>
    );
}
