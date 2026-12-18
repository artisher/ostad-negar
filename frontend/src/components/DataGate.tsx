"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCw, WifiOff, ServerCrash } from "lucide-react";
import { usePathname } from "@/i18n/navigation";
import { loadAll, loadBilling } from "@/lib/storage";
import ExpiredScreen from "./ExpiredScreen";
import { useAppData, useHasPassed } from "@/lib/useAppData";

/** Pages that still open after the subscription has ended. */
export function opensWhenExpired(pathname: string) {
    return ["/subscription", "/settings", "/admin"].some(
        (path) => pathname === path || pathname.startsWith(`${path}/`)
    );
}

/**
 * Shows the page, or, when the subscription has ended, a card to renew or
 * download a backup, or, when the teacher's data could not be loaded (weak
 * internet, server down), a card with a "try again" button instead of a
 * page that keeps loading forever. Tries again by itself when the internet
 * comes back.
 */
export default function DataGate({ children }: { children: React.ReactNode }) {
    const { loadError, subscription } = useAppData();
    const pathname = usePathname();

    // The subscription ran out while the app was open. The server decides,
    // because this device's clock may be wrong.
    const seemsOver = useHasPassed(subscription?.active ? subscription.until : null);
    useEffect(() => {
        if (seemsOver) loadBilling().catch(() => {});
    }, [seemsOver]);

    useEffect(() => {
        if (!loadError) return;
        const retry = () => void loadAll();
        window.addEventListener("online", retry);
        return () => window.removeEventListener("online", retry);
    }, [loadError]);

    if (subscription && !subscription.active && !opensWhenExpired(pathname)) return <ExpiredScreen />;
    if (!loadError) return <>{children}</>;
    return <LoadErrorCard code={loadError} />;
}

function LoadErrorCard({ code }: { code: string }) {
    const t = useTranslations("LoadError");
    const [isRetrying, setIsRetrying] = useState(false);
    const isNetwork = code === "network";
    const Icon = isNetwork ? WifiOff : ServerCrash;

    async function retry() {
        setIsRetrying(true);
        await loadAll();
        setIsRetrying(false);
    }

    return (
        <div className="anim-rise mx-auto mt-10 flex max-w-md flex-col items-center rounded-3xl border border-line bg-white px-6 py-10 text-center shadow-sm">
            <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-soft text-navy">
                <Icon size={30} />
            </span>
            <h2 className="text-xl font-extrabold text-navy">{t(isNetwork ? "networkTitle" : "serverTitle")}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">{t(isNetwork ? "networkText" : "serverText")}</p>
            <button
                type="button"
                onClick={retry}
                disabled={isRetrying}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy px-6 py-3 text-sm font-bold text-white hover:bg-navy-2 disabled:opacity-70"
            >
                <RotateCw size={17} className={isRetrying ? "animate-spin" : undefined} />
                {t(isRetrying ? "retrying" : "retry")}
            </button>
        </div>
    );
}
