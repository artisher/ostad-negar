"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, getAuthOptions, resetPassword, sendCode } from "@/lib/storage";
import { AuthShell, BackButton, CodeInput, ErrorBox, Field, ResendCode, SubmitButton, retryAfter } from "./AuthParts";
import { NewPasswordFields } from "./AuthForm";

/** Forgot password: a code by SMS, then a new password. */
export default function ForgotPasswordForm() {
    const t = useTranslations("Auth");
    const tErrors = useTranslations("Errors");
    const router = useRouter();

    // null while asking the server whether SMS codes are on
    const [available, setAvailable] = useState<boolean | null>(null);
    const [phone, setPhone] = useState("");
    const [codeSent, setCodeSent] = useState<{ at: number; wait: number } | null>(null);
    const [code, setCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [repeat, setRepeat] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [needsSupport, setNeedsSupport] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        getAuthOptions()
            .then((options) => setAvailable(options.smsVerification))
            .catch(() => setAvailable(false));
    }, []);

    function showError(caught: unknown) {
        const reason = caught instanceof ApiError ? caught.reason : "serverError";
        setError(tErrors.has(reason) ? tErrors(reason) : tErrors("serverError"));
        setNeedsSupport(["smsIranOnly", "tooManyCodes", "smsUnavailable", "accountBlocked"].includes(reason));
    }

    async function requestCode() {
        const result = await sendCode(phone, "reset");
        setCode("");
        setCodeSent({ at: Date.now(), wait: result.resendAfter ?? 120 });
    }

    async function handlePhone(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;
        setError(null);
        setNeedsSupport(false);
        setIsSubmitting(true);
        try {
            await requestCode();
        } catch (caught) {
            if (caught instanceof ApiError && caught.code === "codeTooSoon") {
                setCodeSent({ at: Date.now(), wait: retryAfter(caught.details) });
            } else {
                showError(caught);
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    async function handleReset(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;
        if (code.length !== 6) {
            setError(tErrors("codeRequired"));
            return;
        }
        if (newPassword !== repeat) {
            setError(tErrors("passwordsDontMatch"));
            return;
        }
        setError(null);
        setNeedsSupport(false);
        setIsSubmitting(true);
        try {
            await resetPassword(phone, code, newPassword);
            router.replace("/dashboard");
        } catch (caught) {
            showError(caught);
            setIsSubmitting(false);
        }
    }

    const supportLink = (
        <>
            {" "}
            <Link href="/contact" className="font-semibold underline underline-offset-4">
                {t("contactSupport")}
            </Link>
        </>
    );

    return (
        <AuthShell>
            <span className="anim-pop flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <KeyRound size={22} />
            </span>
            <h1 className="mt-4 text-2xl font-bold">{t("forgotTitle")}</h1>

            {available === false && (
                <p className="mt-3 text-sm leading-7 text-slate-600">
                    {t.rich("forgotUnavailable", {
                        link: (chunks) => (
                            <Link href="/contact" className="font-semibold text-mint-dark hover:underline">
                                {chunks}
                            </Link>
                        ),
                    })}
                </p>
            )}

            {available && !codeSent && (
                <>
                    <p className="mt-2 text-sm leading-6 text-slate-500">{t("forgotSubtitle")}</p>
                    <form onSubmit={handlePhone} className="mt-7 space-y-4" noValidate>
                        <Field id="phone" label={t("phone")}>
                            <input
                                id="phone"
                                required
                                autoFocus
                                type="tel"
                                dir="ltr"
                                inputMode="tel"
                                autoComplete="tel"
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                                placeholder={t("phonePlaceholder")}
                                className="form-select text-start"
                            />
                        </Field>
                        {error && (
                            <ErrorBox>
                                {error}
                                {needsSupport && supportLink}
                            </ErrorBox>
                        )}
                        <SubmitButton disabled={isSubmitting || !phone.trim()}>{t("sendCodeButton")}</SubmitButton>
                    </form>
                </>
            )}

            {available && codeSent && (
                <div className="anim-fade">
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        {t.rich("resetSubtitle", {
                            phone: () => (
                                <span dir="ltr" className="font-semibold text-navy">
                                    {phone}
                                </span>
                            ),
                        })}
                    </p>
                    <NewPasswordFields
                        newPassword={newPassword}
                        repeat={repeat}
                        onNewPassword={setNewPassword}
                        onRepeat={setRepeat}
                        error={error && needsSupport ? null : error}
                        isSubmitting={isSubmitting || code.length !== 6}
                        onSubmit={handleReset}
                        button={t("resetButton")}
                    >
                        <CodeInput value={code} onChange={setCode} />
                        <ResendCode
                            key={codeSent.at}
                            waitSeconds={codeSent.wait}
                            onResend={async () => {
                                setError(null);
                                try {
                                    await requestCode();
                                } catch (caught) {
                                    if (caught instanceof ApiError && caught.code === "codeTooSoon") {
                                        setCodeSent({ at: Date.now(), wait: retryAfter(caught.details) });
                                    } else {
                                        showError(caught);
                                    }
                                }
                            }}
                        />
                    </NewPasswordFields>
                    {error && needsSupport && (
                        <div className="mt-4">
                            <ErrorBox>
                                {error}
                                {supportLink}
                            </ErrorBox>
                        </div>
                    )}
                    <BackButton
                        onClick={() => {
                            setCodeSent(null);
                            setError(null);
                        }}
                    >
                        {t("changePhone")}
                    </BackButton>
                </div>
            )}

            <p className="mt-6 text-center text-sm text-slate-500">
                <Link href="/login" className="font-semibold text-mint-dark hover:underline">
                    {t("backToLogin")}
                </Link>
            </p>
        </AuthShell>
    );
}
