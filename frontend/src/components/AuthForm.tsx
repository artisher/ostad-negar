"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, MessageSquareText } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, getAuthOptions, login, register, sendCode, setNewPassword } from "@/lib/storage";
import LanguagePicker from "./LanguagePicker";
import {
    AuthShell,
    BackButton,
    CodeInput,
    ErrorBox,
    Field,
    PasswordInput,
    ResendCode,
    SubmitButton,
    retryAfter,
} from "./AuthParts";

/** Only go back to pages inside the app after logging in (never another site). */
function safeNext(value: string | null) {
    return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
    const t = useTranslations("Auth");
    const tErrors = useTranslations("Errors");
    const router = useRouter();
    // Read from the address after the page opens (and not with useSearchParams),
    // so the form is part of the page that search engines and slow phones get
    const [next, setNext] = useState<string | null>(null);
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setNext(new URLSearchParams(window.location.search).get("next"));
    }, []);

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [languages, setLanguages] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isBlocked, setIsBlocked] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    // Signed in with a temporary password from support: choose a new one first
    const [isChoosingNew, setIsChoosingNew] = useState(false);
    // Sign-up with SMS codes on: the code step, and when the last code was sent
    const [smsVerification, setSmsVerification] = useState(false);
    const [codeSent, setCodeSent] = useState<{ at: number; wait: number } | null>(null);

    const isRegister = mode === "register";
    const goOn = () => router.replace(safeNext(next));

    useEffect(() => {
        if (!isRegister) return;
        getAuthOptions()
            .then((options) => setSmsVerification(options.smsVerification))
            .catch(() => setSmsVerification(false));
    }, [isRegister]);

    function showError(caught: unknown) {
        const code = caught instanceof ApiError ? caught.reason : "serverError";
        setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
        setIsBlocked(code === "accountBlocked");
        return code;
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;

        setError(null);
        setIsBlocked(false);

        if (isRegister && languages.length === 0) {
            setError(tErrors("languagesRequired"));
            return;
        }

        if (isRegister && password.length < 8) {
            setError(tErrors("passwordTooShort"));
            return;
        }

        setIsSubmitting(true);
        try {
            if (isRegister && smsVerification) {
                // First prove the number is theirs; numbers outside Iran skip this (when they may sign up)
                const result = await sendCode(phone, "register");
                if (result.sent) {
                    setCodeSent({ at: Date.now(), wait: result.resendAfter ?? 120 });
                    setIsSubmitting(false);
                    return;
                }
            }
            if (isRegister) {
                await register(name.trim(), phone, password, languages);
            } else {
                await login(phone, password);
            }
            goOn();
        } catch (caught) {
            setIsSubmitting(false);
            if (caught instanceof ApiError && caught.code === "passwordChangeRequired") {
                setIsChoosingNew(true);
                return;
            }
            // A code was sent a moment ago: go to the code step and wait out the rest
            if (caught instanceof ApiError && caught.code === "codeTooSoon") {
                setCodeSent({ at: Date.now(), wait: retryAfter(caught.details) });
                return;
            }
            showError(caught);
        }
    }

    const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";

    if (isChoosingNew) {
        return (
            <AuthShell>
                <NewPasswordStep
                    phone={phone}
                    temporaryPassword={password}
                    onBack={() => {
                        setIsChoosingNew(false);
                        setPassword("");
                    }}
                    onDone={goOn}
                />
            </AuthShell>
        );
    }

    if (codeSent) {
        return (
            <AuthShell>
                <RegisterCodeStep
                    phone={phone}
                    codeSent={codeSent}
                    onResent={(wait) => setCodeSent({ at: Date.now(), wait })}
                    onConfirm={(code) => register(name.trim(), phone, password, languages, code)}
                    onBack={() => {
                        setCodeSent(null);
                        setError(null);
                    }}
                    onDone={goOn}
                />
            </AuthShell>
        );
    }

    return (
        <AuthShell>
            <h1 className="text-2xl font-bold">{isRegister ? t("registerTitle") : t("loginTitle")}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
                {isRegister ? t("registerSubtitle") : t("loginSubtitle")}
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
                {isRegister && (
                    <Field id="name" label={t("name")}>
                        <input
                            id="name"
                            required
                            autoComplete="name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder={t("namePlaceholder")}
                            className="form-select"
                        />
                    </Field>
                )}

                {isRegister && (
                    <div>
                        <p id="languages-label" className="mb-2 text-sm font-medium text-navy">
                            {t("languages")}
                        </p>
                        <LanguagePicker value={languages} onChange={setLanguages} labelledBy="languages-label" />
                        <p className="mt-1.5 text-xs text-slate-500">{t("languagesHint")}</p>
                    </div>
                )}

                <Field id="phone" label={t("phone")}>
                    <input
                        id="phone"
                        required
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

                <Field id="password" label={t("password")} hint={isRegister ? t("passwordHint") : undefined}>
                    <PasswordInput
                        id="password"
                        value={password}
                        onChange={setPassword}
                        autoComplete={isRegister ? "new-password" : "current-password"}
                        minLength={isRegister ? 8 : undefined}
                    />
                </Field>

                {!isRegister && (
                    <p className="text-xs text-slate-500">
                        {t.rich("forgotPassword", {
                            link: (chunks) => (
                                <Link href="/forgot-password" className="font-semibold text-mint-dark hover:underline">
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </p>
                )}

                {error && (
                    <ErrorBox>
                        {error}
                        {isBlocked && (
                            <>
                                {" "}
                                <Link href="/contact" className="font-semibold underline underline-offset-4">
                                    {t("contactSupport")}
                                </Link>
                            </>
                        )}
                    </ErrorBox>
                )}

                {isRegister && (
                    <p className="text-xs leading-6 text-slate-500">
                        {t.rich("agreeTerms", {
                            terms: (chunks) => (
                                <Link href="/terms" target="_blank" className="font-semibold text-mint-dark hover:underline">
                                    {chunks}
                                </Link>
                            ),
                            privacy: (chunks) => (
                                <Link href="/privacy" target="_blank" className="font-semibold text-mint-dark hover:underline">
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </p>
                )}

                <SubmitButton disabled={isSubmitting || !phone.trim() || !password || (isRegister && (!name.trim() || languages.length === 0))}>
                    {isRegister ? t("registerButton") : t("loginButton")}
                </SubmitButton>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
                {isRegister ? t("haveAccount") : t("noAccount")}{" "}
                <Link
                    href={`${isRegister ? "/login" : "/register"}${nextQuery}`}
                    className="font-semibold text-mint-dark hover:underline"
                >
                    {isRegister ? t("goLogin") : t("goRegister")}
                </Link>
            </p>
        </AuthShell>
    );
}

/** Sign-up, second step: the code texted to the phone. */
function RegisterCodeStep({
    phone,
    codeSent,
    onResent,
    onConfirm,
    onBack,
    onDone,
}: {
    phone: string;
    codeSent: { at: number; wait: number };
    onResent: (wait: number) => void;
    onConfirm: (code: string) => Promise<unknown>;
    onBack: () => void;
    onDone: () => void;
}) {
    const t = useTranslations("Auth");
    const tErrors = useTranslations("Errors");
    const [code, setCode] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const errorText = (caught: unknown) => {
        const reason = caught instanceof ApiError ? caught.reason : "serverError";
        return tErrors.has(reason) ? tErrors(reason) : tErrors("serverError");
    };

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting || code.length !== 6) return;
        setError(null);
        setIsSubmitting(true);
        try {
            await onConfirm(code);
            onDone();
        } catch (caught) {
            setError(errorText(caught));
            setIsSubmitting(false);
        }
    }

    return (
        <div className="anim-fade">
            <span className="anim-pop flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-mint-dark">
                <MessageSquareText size={22} />
            </span>
            <h1 className="mt-4 text-2xl font-bold">{t("codeTitle")}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
                {t.rich("codeSubtitle", {
                    phone: () => (
                        <span dir="ltr" className="font-semibold text-navy">
                            {phone}
                        </span>
                    ),
                })}
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
                <CodeInput value={code} onChange={setCode} />
                {error && <ErrorBox>{error}</ErrorBox>}
                <SubmitButton disabled={isSubmitting || code.length !== 6}>{t("codeRegisterButton")}</SubmitButton>
                <ResendCode
                    key={codeSent.at}
                    waitSeconds={codeSent.wait}
                    onResend={async () => {
                        setError(null);
                        try {
                            const result = await sendCode(phone, "register");
                            setCode("");
                            onResent(result.resendAfter ?? 120);
                        } catch (caught) {
                            if (caught instanceof ApiError && caught.code === "codeTooSoon") {
                                onResent(retryAfter(caught.details));
                            } else {
                                setError(errorText(caught));
                            }
                        }
                    }}
                />
            </form>

            <BackButton onClick={onBack}>{t("changePhone")}</BackButton>
        </div>
    );
}

/** After signing in with a temporary password: choose your own before going in. */
function NewPasswordStep({
    phone,
    temporaryPassword,
    onBack,
    onDone,
}: {
    phone: string;
    temporaryPassword: string;
    onBack: () => void;
    onDone: () => void;
}) {
    const t = useTranslations("Auth");
    const tErrors = useTranslations("Errors");
    const [newPassword, setNewPasswordValue] = useState("");
    const [repeat, setRepeat] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isSubmitting) return;
        if (newPassword !== repeat) {
            setError(tErrors("passwordsDontMatch"));
            return;
        }

        setError(null);
        setIsSubmitting(true);
        try {
            await setNewPassword(phone, temporaryPassword, newPassword);
            onDone();
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
            setIsSubmitting(false);
        }
    }

    return (
        <div className="anim-fade">
            <span className="anim-pop flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <KeyRound size={22} />
            </span>
            <h1 className="mt-4 text-2xl font-bold">{t("newPasswordTitle")}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">{t("newPasswordSubtitle")}</p>

            <NewPasswordFields
                newPassword={newPassword}
                repeat={repeat}
                onNewPassword={setNewPasswordValue}
                onRepeat={setRepeat}
                error={error}
                isSubmitting={isSubmitting}
                onSubmit={handleSubmit}
                button={t("newPasswordButton")}
            />

            <BackButton onClick={onBack}>{t("backToLogin")}</BackButton>
        </div>
    );
}

/** New password + repeat, used after a temporary password and after an SMS code. */
export function NewPasswordFields({
    newPassword,
    repeat,
    onNewPassword,
    onRepeat,
    error,
    isSubmitting,
    onSubmit,
    button,
    children,
}: {
    newPassword: string;
    repeat: string;
    onNewPassword: (value: string) => void;
    onRepeat: (value: string) => void;
    error: string | null;
    isSubmitting: boolean;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    button: string;
    /** Fields shown above the passwords (the SMS code). */
    children?: React.ReactNode;
}) {
    const t = useTranslations("Auth");

    return (
        <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
            {children}
            <Field id="new-password" label={t("newPassword")} hint={t("passwordHint")}>
                <PasswordInput
                    id="new-password"
                    value={newPassword}
                    onChange={onNewPassword}
                    autoComplete="new-password"
                    autoFocus={!children}
                    minLength={8}
                />
            </Field>

            <Field id="repeat-password" label={t("repeatPassword")}>
                <PasswordInput id="repeat-password" value={repeat} onChange={onRepeat} autoComplete="new-password" />
            </Field>

            {error && <ErrorBox>{error}</ErrorBox>}

            <SubmitButton disabled={isSubmitting || !newPassword || !repeat}>{button}</SubmitButton>
        </form>
    );
}
