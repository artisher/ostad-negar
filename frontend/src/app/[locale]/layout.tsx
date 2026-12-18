import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import Script from "next/script";
import { routing } from "@/i18n/routing";
import ServiceWorker from "@/components/ServiceWorker";
import { SITE_URL } from "@/lib/metadata";
import "../globals.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Meta" });
    const siteName = t("siteName");
    const title = t("homeTitle");
    const description = t("description");
    // The picture shown when the link is shared (Telegram, WhatsApp, ...)
    const image = { url: `/og/og-${locale}.png`, width: 1200, height: 630, alt: title };

    return {
        metadataBase: new URL(SITE_URL),
        title: { default: title, template: `%s | ${siteName}` },
        description,
        applicationName: siteName,
        appleWebApp: { capable: true, title: siteName, statusBarStyle: "default" },
        openGraph: {
            type: "website",
            siteName,
            title,
            description,
            locale: locale === "fa" ? "fa_IR" : "en_US",
            url: `/${locale}`,
            images: [image],
        },
        twitter: { card: "summary_large_image", title, description, images: [image.url] },
        // Proves to enamad.ir that this site is ours (keep it: Enamad checks it again later)
        other: { enamad: "63907209" },
        // Proves to Google Search Console that this site is ours (keep it, Google checks again)
        verification: { google: "nYsaBh5nIKx79lnnQ1hxOa8V0ryxNyRbnruG-M5IOWg" },
    };
}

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
