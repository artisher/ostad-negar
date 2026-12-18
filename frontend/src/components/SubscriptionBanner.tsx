"use client";

import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Clock } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { opensWhenExpired } from "./DataGate";
import { useAppData } from "@/lib/useAppData";

/** Whole days left until `until` (0 once it has passed). */
export function daysUntil(until: string) {
    return Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000));
}

/** Warns when the trial or subscription is ending soon or has ended. */
export default function SubscriptionBanner() {
    const t = useTranslations("Subscription");
    const locale = useLocale();
    const pathname = usePathname();
    const { subscription } = useAppData();

    if (!subscription || pathname.startsWith("/subscription")) return null;

    const days = subscription.until ? daysUntil(subscription.until) : 0;
    if (subscription.active && days > 5) return null;

    const expired = !subscription.active;
    // Other pages show the "subscription ended" card instead
    if (expired && !opensWhenExpired(pathname)) return null;
    const count = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(days);

    return (
        <div
            className={`anim-drop flex items-center gap-3 border-b px-4 py-2 text-xs sm:px-5 sm:py-3 sm:text-sm md:px-8 ${
                expired ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
        >
            <p className="flex flex-1 items-center gap-2">
                {expired ? <AlertTriangle size={17} className="shrink-0" /> : <Clock size={17} className="shrink-0" />}
                {expired
                    ? t("bannerExpired")
                    : subscription.trial
                      ? t("bannerTrial", { days: count })
                      : t("bannerEnding", { days: count })}
            </p>
            <Link
                href="/subscription"
                className="shrink-0 whitespace-nowrap rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-navy-2 sm:px-4"
            >
                {expired ? t("renew") : t("seePlans")}
            </Link>
        </div>
    );
}
