"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Sends a page crash to the server log, so it can be found and fixed. */
export function reportError(error: Error & { digest?: string }) {
    try {
        void fetch("/api/client-errors", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                message: String(error.message || error.name || "Error").slice(0, 500),
                digest: error.digest?.slice(0, 100),
                path: window.location.pathname.slice(0, 200),
            }),
            keepalive: true,
        }).catch(() => {});
    } catch {
        // Reporting must never cause a second error
    }
}

/**
 * What a page shows when something unexpected breaks: an apology, a "try
 * again" button and a way back, in the site's own look and language.
 */
export default function ErrorScreen({
    error,
    reset,
    homeHref,
    fullPage = false,
}: {
    error: Error & { digest?: string };
    reset: () => void;
    homeHref: "/" | "/dashboard";
    fullPage?: boolean;
}) {
    const t = useTranslations("ErrorPage");

    useEffect(() => {
        reportError(error);
    }, [error]);

    return (
        <div
            className={
                fullPage
                    ? "flex min-h-screen items-center justify-center bg-mist px-5"
                    : "flex justify-center px-1 pt-10"
            }
        >
            <div className="anim-rise flex w-full max-w-md flex-col items-center rounded-3xl border border-line bg-white px-6 py-10 text-center shadow-sm">
                <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                    <TriangleAlert size={30} />
                </span>
                <h1 className="text-xl font-extrabold text-navy">{t("title")}</h1>
                <p className="mt-2 text-sm leading-7 text-slate-500">{t("text")}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center gap-2 rounded-xl bg-navy px-6 py-3 text-sm font-bold text-white hover:bg-navy-2"
                    >
                        <RotateCw size={17} />
                        {t("retry")}
                    </button>
                    <Link
                        href={homeHref}
                        className="rounded-xl border border-line px-6 py-3 text-sm font-bold text-navy hover:bg-soft"
                    >
                        {t(homeHref === "/" ? "home" : "dashboard")}
                    </Link>
                </div>
                {error.digest && <p className="mt-6 text-xs text-slate-400" dir="ltr">{error.digest}</p>}
            </div>
        </div>
    );
}
