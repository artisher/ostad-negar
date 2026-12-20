"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowRight, Eye, EyeOff, GraduationCap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import LanguageSwitcher from "./LanguageSwitcher";

/** The page around the sign-in, sign-up and forgot-password cards. */
export function AuthShell({ children }: { children: React.ReactNode }) {
    const t = useTranslations("Auth");
    const tCommon = useTranslations("Common");

    return (
        <main className="flex min-h-screen flex-col bg-mist text-navy">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
                <Link href="/" className="flex items-center gap-3" aria-label={t("backHome")}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
                        <GraduationCap size={22} />
                    </span>
                    <span className="text-lg font-bold">{tCommon("brand")}</span>
                </Link>
                <LanguageSwitcher className="text-slate-600 hover:bg-slate-100" />
            </header>

            <div className="flex flex-1 items-center justify-center px-5 pb-16">
                <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
                    {children}
                </div>
            </div>
        </main>
    );
}

export function Field({
    id,
    label,
    hint,
    children,
}: {
    id: string;
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className="mb-2 block text-sm font-medium">
                {label}
            </label>
            {children}
            {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
        </div>
    );
}

/** A password box with a show/hide button. */
export function PasswordInput({
    id,
    value,
    onChange,
    autoComplete,
    autoFocus,
    minLength,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: string;
    autoFocus?: boolean;
    minLength?: number;
}) {
    const t = useTranslations("Auth");
    const [shown, setShown] = useState(false);

    return (
        <div className="relative">
            <input
                id={id}
                required
                autoFocus={autoFocus}
                type={shown ? "text" : "password"}
                dir="ltr"
                autoComplete={autoComplete}
                minLength={minLength}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="form-select pe-12"
            />
            <button
                type="button"
                onClick={() => setShown((now) => !now)}
                aria-label={shown ? t("hidePassword") : t("showPassword")}
                title={shown ? t("hidePassword") : t("showPassword")}
                className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy"
            >
                {shown ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
        </div>
    );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
    return (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span>{children}</span>
        </p>
    );
}

export function SubmitButton({ disabled, children }: { disabled: boolean; children: React.ReactNode }) {
    return (
        <button
            type="submit"
            disabled={disabled}
            className="w-full rounded-xl bg-navy px-4 py-3.5 text-sm font-bold text-white transition hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-40"
        >
            {children}
        </button>
    );
}

export function BackButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="group mx-auto mt-6 flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-navy"
        >
            <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-1 ltr:rotate-180 ltr:group-hover:-translate-x-1"
            />
            {children}
        </button>
    );
}

/** Where the 6-digit SMS code is typed; phones can fill it in from the message. */
export function CodeInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const t = useTranslations("Auth");

    return (
        <Field id="sms-code" label={t("code")}>
            <input
                id="sms-code"
                required
                autoFocus
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="------"
                value={value}
                onChange={(event) => onChange(toLatinDigits(event.target.value).replace(/\D/g, "").slice(0, 6))}
                className="form-select text-center font-mono text-2xl tracking-[0.5em]"
            />
        </Field>
    );
}

/**
 * "Send again" with a countdown, so nobody asks for codes faster than the
 * server allows. Give it a new key after each code so the countdown restarts.
 */
export function ResendCode({ waitSeconds, onResend }: { waitSeconds: number; onResend: () => Promise<void> }) {
    const t = useTranslations("Auth");
    const [left, setLeft] = useState(waitSeconds);
    const [isSending, setIsSending] = useState(false);

    useEffect(() => {
        if (left <= 0) return;
        const timer = window.setTimeout(() => setLeft((now) => now - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [left]);

    if (left > 0) {
        return <p className="text-center text-xs text-slate-500">{t("resendIn", { seconds: left })}</p>;
    }

    return (
        <button
            type="button"
            disabled={isSending}
            onClick={async () => {
                setIsSending(true);
                try {
                    await onResend();
                } finally {
                    setIsSending(false);
                }
            }}
            className="mx-auto block text-xs font-semibold text-mint-dark hover:underline disabled:opacity-40"
        >
            {t("resend")}
        </button>
    );
}

export const toLatinDigits = (value: string) =>
    value
        .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));

/** Seconds to wait before another code, from a "codeTooSoon" answer. */
export function retryAfter(details: unknown) {
    const value = (details as { retryAfter?: number } | undefined)?.retryAfter;
    return typeof value === "number" ? value : 0;
}
