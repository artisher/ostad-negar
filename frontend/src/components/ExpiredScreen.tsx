"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CreditCard, Download, Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ApiError, downloadBackupFile } from "@/lib/storage";
import { useAppData } from "@/lib/useAppData";

/** Shown instead of the app once the subscription has ended: renew, or take a backup. */
export default function ExpiredScreen() {
    const t = useTranslations("Expired");
    const tErrors = useTranslations("Errors");
    const { subscription } = useAppData();
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function backup() {
        setIsBusy(true);
        setError(null);
        try {
            await downloadBackupFile();
        } catch (problem) {
            const code = problem instanceof ApiError ? problem.code : "serverError";
            setError(tErrors(tErrors.has(code) ? code : "serverError"));
        } finally {
            setIsBusy(false);
        }
    }

    return (
        <section className="anim-rise mx-auto mt-6 flex max-w-md flex-col items-center rounded-3xl border border-line bg-white px-6 py-10 text-center shadow-sm sm:mt-12">
            <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-soft text-navy">
                <Lock size={30} />
            </span>
            <h1 className="text-xl font-extrabold text-navy">{t(subscription?.trial ? "giftTitle" : "title")}</h1>
            <p className="mt-2 text-sm leading-7 text-slate-600">{t("text")}</p>

            <Link
                href="/subscription"
                className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-mint px-6 py-3.5 text-sm font-bold text-on-mint hover:bg-mint-2"
            >
                <CreditCard size={18} />
                {t("renew")}
            </Link>
            <button
                type="button"
                onClick={backup}
                disabled={isBusy}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-edge px-6 py-3.5 text-sm font-semibold text-navy hover:border-navy disabled:opacity-50"
            >
                <Download size={18} />
                {t(isBusy ? "backupBusy" : "backup")}
            </button>
            <p className="mt-3 text-xs leading-6 text-slate-500">{t("backupHint")}</p>

            {error && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                    {error}
                </p>
            )}
        </section>
    );
}
