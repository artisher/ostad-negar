"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    Database,
    Download,
    KeyRound,
    Languages,
    MonitorSmartphone,
    Moon,
    Palette,
    Sun,
    Trash2,
    Upload,
    UserRound,
} from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import Avatar from "./Avatar";
import LanguagePicker from "./LanguagePicker";
import { useDigits } from "@/lib/digits";
import { useAppData } from "@/lib/useAppData";
import { setTheme, useTheme } from "@/lib/theme";
import {
    ApiError,
    changePassword,
    downloadBackupFile,
    importAllData,
    removePhoto,
    resetAllData,
    savePhoto,
    showSuccess,
    updateProfile,
} from "@/lib/storage";
import { preparePhoto } from "@/lib/photo";
import { confirmDialog } from "./ConfirmDialog";

type Message = { text: string; isError?: boolean };

export default function SettingsPageContent() {
    const t = useTranslations("Settings");
    const digits = useDigits();
    const tErrors = useTranslations("Errors");
    const { user } = useAppData();
    const theme = useTheme();
    const fileInput = useRef<HTMLInputElement>(null);
    const photoInput = useRef<HTMLInputElement>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [isPhotoBusy, setIsPhotoBusy] = useState(false);

    // null = not edited yet, so the field shows the saved name once it loads
    const [nameDraft, setNameDraft] = useState<string | null>(null);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [message, setMessage] = useState<Message | null>(null);
    const [passwordMessage, setPasswordMessage] = useState<Message | null>(null);
    const [isBusy, setIsBusy] = useState(false);

    const name = nameDraft ?? user?.name ?? "";
    // null = not edited yet, so the chips show the saved languages
    const [languagesDraft, setLanguagesDraft] = useState<string[] | null>(null);
    const languages = languagesDraft ?? user?.languages ?? [];

    async function changePhoto(save: () => Promise<void>) {
        setPhotoError(null);
        setIsPhotoBusy(true);
        try {
            await save();
            showSuccess("saved");
        } catch (error) {
            const code = error instanceof ApiError ? error.reason : error instanceof Error ? error.message : "";
            setPhotoError(tErrors(tErrors.has(code) ? code : "serverError"));
        } finally {
            setIsPhotoBusy(false);
        }
    }

    function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void changePhoto(async () => savePhoto(await preparePhoto(file)));
    }

    async function saveLanguages() {
        if (languages.length === 0) return;
        setIsBusy(true);
        const ok = await updateProfile({ languages });
        setIsBusy(false);
        if (ok) {
            setLanguagesDraft(null);
            showSuccess("saved");
        }
    }

    async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!name.trim()) return;

        setIsBusy(true);
        const ok = await updateProfile({ name: name.trim() });
        setIsBusy(false);

        if (ok) {
            setNameDraft(null);
            setMessage({ text: t("saved") });
        }
    }

    async function savePassword(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setPasswordMessage(null);
        setIsBusy(true);

        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword("");
            setNewPassword("");
            setPasswordMessage({ text: t("passwordChanged") });
        } catch (error) {
            const code = error instanceof ApiError ? error.reason : "serverError";
            setPasswordMessage({ text: tErrors.has(code) ? tErrors(code) : tErrors("serverError"), isError: true });
        } finally {
            setIsBusy(false);
        }
    }

    async function downloadBackup() {
        setIsBusy(true);
        try {
            await downloadBackupFile();
        } catch (error) {
            const code = error instanceof ApiError ? error.code : "serverError";
            setMessage({ text: tErrors.has(code) ? tErrors(code) : tErrors("serverError"), isError: true });
        } finally {
            setIsBusy(false);
        }
    }

    async function restoreBackup(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || !(await confirmDialog({ message: t("importConfirm"), confirmLabel: t("importConfirmButton") }))) return;

        setIsBusy(true);
        const ok = await importAllData(await file.text());
        setIsBusy(false);
        setMessage(ok ? { text: t("importSuccess") } : { text: t("importError"), isError: true });
    }

    async function resetData() {
        if (!(await confirmDialog({ message: t("resetConfirm"), danger: true, confirmLabel: t("resetConfirmButton") }))) return;
        setIsBusy(true);
        await resetAllData();
        setIsBusy(false);
    }

    return (
        <div className="anim-stagger max-w-3xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                <p className="mt-2 text-sm text-slate-500">{t("subtitle")}</p>
            </div>

            {message && <Notice message={message} />}

            {/* Profile */}
            <Section icon={<UserRound size={19} />} title={t("profile")}>
                <div className="mb-6 flex flex-wrap items-center gap-4">
                    <Avatar user={user} className="h-20 w-20 text-2xl" />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-navy">{t("photo")}</p>
                        <p className="mt-1 text-xs leading-6 text-slate-500">{t("photoHint")}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => photoInput.current?.click()}
                                disabled={isPhotoBusy || !user}
                                className="flex items-center gap-2 rounded-xl border border-edge px-4 py-2.5 text-sm font-semibold text-navy hover:border-navy disabled:opacity-40"
                            >
                                <Camera size={17} />
                                {t(isPhotoBusy ? "photoSaving" : user?.photo ? "photoChange" : "photoChoose")}
                            </button>
                            {user?.photo && (
                                <button
                                    type="button"
                                    onClick={() => void changePhoto(removePhoto)}
                                    disabled={isPhotoBusy}
                                    className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                                >
                                    <Trash2 size={16} />
                                    {t("photoRemove")}
                                </button>
                            )}
                        </div>
                        {photoError && (
                            <p role="alert" className="mt-2 text-sm text-red-700">
                                {photoError}
                            </p>
                        )}
                        <input
                            ref={photoInput}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/*"
                            onChange={choosePhoto}
                            className="hidden"
                        />
                    </div>
                </div>

                <form onSubmit={saveProfile} className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                            <label htmlFor="teacher-name" className="mb-2 block text-sm font-medium text-navy">
                                {t("teacherName")}
                            </label>
                            <input
                                id="teacher-name"
                                value={name}
                                onChange={(event) => {
                                    setNameDraft(event.target.value);
                                    setMessage(null);
                                }}
                                placeholder={t("teacherNamePlaceholder")}
                                className="form-select"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={nameDraft === null || !name.trim() || isBusy}
                            className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                        >
                            {t("save")}
                        </button>
                    </div>
                    {user && (
                        <p className="text-sm text-slate-500">
                            {t("phoneLabel")}:{" "}
                            <span dir="ltr" className="font-semibold text-navy">
                                {digits(user.phone)}
                            </span>
                        </p>
                    )}
                </form>
            </Section>

            {/* Languages taught: pick the language of the daily sentence on the dashboard */}
            <Section icon={<Languages size={19} />} title={t("teachingLanguages")}>
                <LanguagePicker value={languages} onChange={setLanguagesDraft} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        {languages.length === 0 ? tErrors("languagesRequired") : t("teachingLanguagesHint")}
                    </p>
                    <button
                        type="button"
                        onClick={saveLanguages}
                        disabled={languagesDraft === null || languages.length === 0 || isBusy}
                        className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                    >
                        {t("save")}
                    </button>
                </div>
            </Section>

            {/* Appearance: light / dark / auto (dark mode is on trial) */}
            <Section icon={<Palette size={19} />} title={t("appearance")}>
                <div role="radiogroup" aria-label={t("appearance")} className="grid grid-cols-3 gap-2">
                    {(
                        [
                            { value: "light", icon: <Sun size={18} /> },
                            { value: "dark", icon: <Moon size={18} /> },
                            { value: "auto", icon: <MonitorSmartphone size={18} /> },
                        ] as const
                    ).map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={theme === option.value}
                            onClick={() => setTheme(option.value)}
                            className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm font-medium transition ${theme === option.value ? "border-navy bg-soft text-navy" : "border-line text-slate-500 hover:bg-mist"}`}
                        >
                            {option.icon}
                            {t(`theme_${option.value}`)}
                        </button>
                    ))}
                </div>
                <p className="mt-3 text-xs text-slate-500">{t("themeHint")}</p>
            </Section>

            {/* Password */}
            <Section icon={<KeyRound size={19} />} title={t("password")}>
                <form onSubmit={savePassword} className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label htmlFor="current-password" className="mb-2 block text-sm font-medium text-navy">
                                {t("currentPassword")}
                            </label>
                            <input
                                id="current-password"
                                type="password"
                                dir="ltr"
                                autoComplete="current-password"
                                value={currentPassword}
                                onChange={(event) => setCurrentPassword(event.target.value)}
                                className="form-select"
                            />
                        </div>
                        <div>
                            <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-navy">
                                {t("newPassword")}
                            </label>
                            <input
                                id="new-password"
                                type="password"
                                dir="ltr"
                                autoComplete="new-password"
                                minLength={8}
                                value={newPassword}
                                onChange={(event) => setNewPassword(event.target.value)}
                                className="form-select"
                            />
                        </div>
                    </div>
                    {passwordMessage && <Notice message={passwordMessage} />}
                    <button
                        type="submit"
                        disabled={!currentPassword || !newPassword || isBusy}
                        className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                    >
                        {t("changePassword")}
                    </button>
                </form>
            </Section>

            {/* Language */}
            <Section icon={<Languages size={19} />} title={t("language")}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-500">{t("languageHint")}</p>
                    <LanguageSwitcher className="border border-line text-navy hover:bg-slate-50" />
                </div>
            </Section>

            {/* Data */}
            <Section icon={<Database size={19} />} title={t("data")}>
                <p className="mb-4 text-sm leading-7 text-slate-500">{t("dataHint")}</p>
                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={downloadBackup}
                        disabled={isBusy}
                        className="flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                    >
                        <Download size={17} />
                        {t("export")}
                    </button>
                    <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        disabled={isBusy}
                        className="flex items-center gap-2 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-navy hover:bg-slate-50 disabled:opacity-40"
                    >
                        <Upload size={17} />
                        {t("import")}
                    </button>
                    <input
                        ref={fileInput}
                        type="file"
                        accept="application/json,.json"
                        onChange={restoreBackup}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={resetData}
                        disabled={isBusy}
                        className="flex items-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
                    >
                        <Trash2 size={17} />
                        {t("reset")}
                    </button>
                </div>
            </Section>
        </div>
    );
}

function Notice({ message }: { message: Message }) {
    return (
        <p
            role={message.isError ? "alert" : "status"}
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${message.isError ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}
        >
            {message.isError ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
            {message.text}
        </p>
    );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
    return (
        <section className="rounded-2xl border border-line bg-white p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-navy">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft">{icon}</span>
                {title}
            </h2>
            {children}
        </section>
    );
}
