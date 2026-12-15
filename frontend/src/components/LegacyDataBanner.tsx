"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, HardDriveUpload } from "lucide-react";
import { DATA_CHANGED_EVENT, forgetLegacyData, hasLegacyData, importLegacyData } from "@/lib/storage";
import { confirmDialog } from "./ConfirmDialog";

function subscribe(listener: () => void) {
    window.addEventListener(DATA_CHANGED_EVENT, listener);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, listener);
}

/**
 * Before accounts existed, everything was saved only in the browser.
 * If this browser still has that data, offer to move it into the account.
 */
export default function LegacyDataBanner() {
    const t = useTranslations("Dashboard");
    const hasData = useSyncExternalStore(subscribe, hasLegacyData, () => false);
    const [isBusy, setIsBusy] = useState(false);
    const [isDone, setIsDone] = useState(false);

    if (isDone) {
        return (
            <p role="status" className="anim-pop flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
                <CheckCircle2 size={18} />
                {t("legacyDone")}
            </p>
        );
    }

    if (!hasData) return null;

    async function moveData() {
        setIsBusy(true);
        const ok = await importLegacyData();
        setIsBusy(false);
        if (ok) setIsDone(true);
    }

    async function dropData() {
        if (await confirmDialog({ message: t("legacyDismissConfirm"), danger: true })) forgetLegacyData();
    }

    return (
        <section className="anim-rise rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="flex items-center gap-2 font-bold text-amber-950">
                <HardDriveUpload size={19} />
                {t("legacyTitle")}
            </h2>
            <p className="mt-2 text-sm leading-7 text-amber-900">{t("legacyText")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={moveData}
                    disabled={isBusy}
                    className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                >
                    {t("legacyImport")}
                </button>
                <button
                    type="button"
                    onClick={dropData}
                    disabled={isBusy}
                    className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
                >
                    {t("legacyDismiss")}
                </button>
            </div>
        </section>
    );
}
