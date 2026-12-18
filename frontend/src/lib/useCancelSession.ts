"use client";

import { useTranslations } from "next-intl";
import { confirmDialog } from "@/components/ConfirmDialog";
import { setSessionCancelled, showSuccess, type Session } from "./storage";
import { useDigits } from "./digits";

/** Returns functions that cancel a session (after asking) and bring it back. */
export function useCancelSession() {
    const t = useTranslations("Cancel");
    const digits = useDigits();

    return {
        async cancel(session: Session, className: string) {
            const ok = await confirmDialog({
                title: t("title"),
                message: t("confirm", { name: className, time: digits(session.start) }),
                danger: true,
                confirmLabel: t("confirmButton"),
            });
            if (ok && (await setSessionCancelled(session, true))) showSuccess("sessionCancelled");
        },
        async restore(session: Session) {
            if (await setSessionCancelled(session, false)) showSuccess("sessionRestored");
        },
    };
}
