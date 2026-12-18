"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, HelpCircle } from "lucide-react";

type Request = {
    /** Short question on top; "Delete?" for danger, "Are you sure?" otherwise */
    title?: string;
    message: string;
    /** Red button and warning icon, for things that can't be undone */
    danger?: boolean;
    /** Text of the confirm button; "Delete" for danger, "Confirm" otherwise */
    confirmLabel?: string;
    resolve: (ok: boolean) => void;
};

const OPEN_EVENT = "ostadnegar:confirm";

/**
 * Asks the teacher to confirm something, in the site's own look instead of
 * the browser's grey box. Resolves to true if they confirmed.
 *
 *   if (await confirmDialog({ message: t("confirmDelete"), danger: true })) ...
 */
export function confirmDialog(options: Omit<Request, "resolve">) {
    return new Promise<boolean>((resolve) => {
        window.dispatchEvent(new CustomEvent<Request>(OPEN_EVENT, { detail: { ...options, resolve } }));
    });
}

/** Shows the dialogs asked for with confirmDialog. Mounted once, in the dashboard layout. */
export default function ConfirmHost() {
    const t = useTranslations("Confirm");
    const [request, setRequest] = useState<Request | null>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const onOpen = (event: Event) => {
            const next = (event as CustomEvent<Request>).detail;
            setRequest((current) => {
                current?.resolve(false);
                return next;
            });
        };
        window.addEventListener(OPEN_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_EVENT, onOpen);
    }, []);

    useEffect(() => {
        if (!request) return;
        // Dangerous actions start on "Cancel", so Enter can't delete by accident
        (request.danger ? cancelRef : confirmRef).current?.focus();

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") close(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [request]);

    function close(ok: boolean) {
        request?.resolve(ok);
        setRequest(null);
    }

    if (!request) return null;
    const Icon = request.danger ? AlertTriangle : HelpCircle;

    return (
        <div
            className="anim-fade fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
            onClick={() => close(false)}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                aria-describedby="confirm-message"
                onClick={(event) => event.stopPropagation()}
                className="anim-sheet w-full max-w-sm rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl sm:pb-6"
            >
                <div className="flex items-start gap-4">
                    <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                            request.danger ? "bg-red-50 text-red-500" : "bg-soft text-navy"
                        }`}
                    >
                        <Icon size={24} />
                    </span>
                    <div className="min-w-0 pt-1">
                        <h2 id="confirm-title" className="text-lg font-extrabold text-navy">
                            {request.title ?? (t(request.danger ? "dangerTitle" : "title"))}
                        </h2>
                        <p id="confirm-message" className="mt-1.5 text-sm leading-7 text-slate-600">
                            {request.message}
                        </p>
                    </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                        ref={cancelRef}
                        type="button"
                        onClick={() => close(false)}
                        className="rounded-xl border border-line px-4 py-3 text-sm font-bold text-navy hover:bg-soft"
                    >
                        {t("cancel")}
                    </button>
                    <button
                        ref={confirmRef}
                        type="button"
                        onClick={() => close(true)}
                        className={`rounded-xl px-4 py-3 text-sm font-bold text-white ${
                            request.danger ? "keep-colors bg-red-600 hover:bg-red-700" : "bg-navy hover:bg-navy-2"
                        }`}
                    >
                        {request.confirmLabel ?? t(request.danger ? "delete" : "confirm")}
                    </button>
                </div>
            </div>
        </div>
    );
}
