"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Check, X } from "lucide-react";
import { usePathname } from "@/i18n/navigation";
import { ERROR_EVENT, SUCCESS_EVENT, UNAUTHORIZED_EVENT, logout } from "@/lib/storage";

/** Where each celebration dot flies to (x, y in pixels). */
const BURST = [
    [0, -22],
    [16, -16],
    [22, 0],
    [16, 16],
    [0, 22],
    [-16, 16],
    [-22, 0],
    [-16, -16],
];

/**
 * Shows errors from saving (e.g. no internet) and sends the teacher to the
 * login page when their login has expired.
 */
export default function AppNotices() {
    const t = useTranslations("Errors");
    const tToast = useTranslations("Toasts");
    const locale = useLocale();
    const pathname = usePathname();
    const [error, setError] = useState<string | null>(null);
    // Each success gets a new id, so the same message twice plays again
    const [success, setSuccess] = useState<{ key: string; id: number } | null>(null);

    useEffect(() => {
        let timer: number | undefined;
        let successTimer: number | undefined;

        const onSuccess = (event: Event) => {
            setSuccess({ key: (event as CustomEvent<string>).detail, id: Date.now() });
            window.clearTimeout(successTimer);
            successTimer = window.setTimeout(() => setSuccess(null), 2600);
        };

        const onError = (event: Event) => {
            setError((event as CustomEvent<string>).detail);
            window.clearTimeout(timer);
            timer = window.setTimeout(() => setError(null), 8000);
        };

        const onUnauthorized = () => {
            // Clear the expired login cookie first, so the login page doesn't bounce back here
            void logout().finally(() => {
                window.location.replace(`/${locale}/login?next=${encodeURIComponent(pathname)}`);
            });
        };

        window.addEventListener(ERROR_EVENT, onError);
        window.addEventListener(SUCCESS_EVENT, onSuccess);
        window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
        return () => {
            window.clearTimeout(timer);
            window.clearTimeout(successTimer);
            window.removeEventListener(ERROR_EVENT, onError);
            window.removeEventListener(SUCCESS_EVENT, onSuccess);
            window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
        };
    }, [locale, pathname]);

    if (!error) {
        if (!success) return null;
        return (
            <div
                key={success.id}
                role="status"
                className="keep-colors anim-pop fixed inset-x-4 bottom-24 z-[60] mx-auto flex w-fit max-w-md items-center gap-3 rounded-full bg-navy py-3 pe-5 ps-3 text-sm font-semibold text-white shadow-xl lg:bottom-6"
            >
                <span className="relative flex h-7 w-7 items-center justify-center">
                    {BURST.map(([dx, dy], index) => (
                        <span
                            key={index}
                            aria-hidden
                            className="anim-burst absolute h-1.5 w-1.5 rounded-full"
                            style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, background: index % 2 ? "#14C78B" : "#FBBF24" } as React.CSSProperties}
                        />
                    ))}
                    <span className="anim-check flex h-7 w-7 items-center justify-center rounded-full bg-mint">
                        <Check size={17} strokeWidth={3} />
                    </span>
                </span>
                {tToast.has(success.key) ? tToast(success.key) : tToast("saved")}
            </div>
        );
    }

    return (
        <div
            role="alert"
            className="anim-rise fixed inset-x-4 bottom-24 z-[60] lg:bottom-4 mx-auto flex max-w-md items-start gap-3 rounded-xl bg-red-600 p-4 text-sm text-[#FFFFFF] shadow-xl"
        >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p className="flex-1 leading-6">{t.has(error) ? t(error) : t("serverError")}</p>
            <button
                type="button"
                onClick={() => setError(null)}
                aria-label={t("dismiss")}
                className="rounded-lg p-1 hover:bg-white/15"
            >
                <X size={16} />
            </button>
        </div>
    );
}
