"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { useDigits } from "@/lib/digits";

const DISMISSED_KEY = "ostadnegar-install-dismissed";
const QUIET_DAYS = 14;
const SHOW_AFTER_MS = 4000;

/** Chrome's install event (not in the TypeScript DOM types yet). */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function isInstalled() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

function isIos() {
    const ua = navigator.userAgent;
    // iPadOS says "Macintosh" but has a touch screen
    return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

function isPhoneOrTablet() {
    return isIos() || /android/i.test(navigator.userAgent);
}

function closedRecently() {
    try {
        const closedAt = Number(localStorage.getItem(DISMISSED_KEY));
        return closedAt > 0 && Date.now() - closedAt < QUIET_DAYS * 24 * 60 * 60 * 1000;
    } catch {
        return false;
    }
}

/**
 * Asks teachers on a phone to add OstadNegar to their home screen.
 * Android: one "Install" button. iPhone/iPad: the steps, since Safari has no button for it.
 * Nothing shows once it is installed, and closing it keeps it away for two weeks.
 */
export default function InstallPrompt() {
    const t = useTranslations("Install");
    const [mode, setMode] = useState<"android" | "ios" | null>(null);
    const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

    useEffect(() => {
        if (isInstalled() || closedRecently() || !isPhoneOrTablet()) return;

        let timer: number | undefined;

        if (isIos()) {
            timer = window.setTimeout(() => setMode("ios"), SHOW_AFTER_MS);
        }

        // Android (Chrome, Samsung Internet, Edge): the browser says when it can install
        const onInstallable = (event: Event) => {
            event.preventDefault();
            setInstallEvent(event as InstallEvent);
            window.clearTimeout(timer);
            timer = window.setTimeout(() => setMode("android"), SHOW_AFTER_MS);
        };
        const onInstalled = () => {
            setMode(null);
            setInstallEvent(null);
        };

        window.addEventListener("beforeinstallprompt", onInstallable);
        window.addEventListener("appinstalled", onInstalled);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("beforeinstallprompt", onInstallable);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    if (!mode) return null;

    function close() {
        try {
            localStorage.setItem(DISMISSED_KEY, String(Date.now()));
        } catch {
            // it only comes back on the next visit
        }
        setMode(null);
    }

    async function install() {
        if (!installEvent) return;
        await installEvent.prompt();
        const { outcome } = await installEvent.userChoice;
        setInstallEvent(null);
        // Saying "no" in the browser's own box counts as closing it
        if (outcome === "accepted") setMode(null);
        else close();
    }

    return (
        <div className="anim-fade fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 p-3 sm:items-center" onClick={close}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="install-title"
                onClick={(event) => event.stopPropagation()}
                className="anim-sheet relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl"
            >
                <div className="anim-blob pointer-events-none absolute inset-x-0 -top-16 mx-auto h-40 w-40 rounded-full bg-mint/25 blur-3xl" />

                <button
                    type="button"
                    onClick={close}
                    aria-label={t("close")}
                    className="absolute end-3 top-3 rounded-xl p-2 text-slate-400 hover:bg-slate-100"
                >
                    <X size={20} />
                </button>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/icons/icon-192.png"
                    alt=""
                    width={72}
                    height={72}
                    className="anim-pop relative mx-auto h-18 w-18 rounded-2xl shadow-lg shadow-navy/20"
                />

                <h2 id="install-title" className="relative mt-4 text-lg font-bold text-navy">
                    {t("title")}
                </h2>
                <p className="relative mt-2 text-sm leading-7 text-slate-500">{t("subtitle")}</p>

                {mode === "android" ? (
                    <button
                        type="button"
                        onClick={install}
                        className="anim-glow relative mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-mint py-3.5 text-base font-bold text-on-mint hover:bg-mint-2"
                    >
                        <Download size={19} />
                        {t("install")}
                    </button>
                ) : (
                    <ol className="anim-stagger relative mt-5 space-y-2.5 text-start text-sm text-navy">
                        <IosStep number={1} icon={<Share size={18} className="text-blue-500" />} text={t("iosStep1")} />
                        <IosStep number={2} icon={<SquarePlus size={18} />} text={t("iosStep2")} />
                        <IosStep number={3} icon={<span className="text-xs font-bold text-blue-500">Add</span>} text={t("iosStep3")} />
                    </ol>
                )}

                <button
                    type="button"
                    onClick={close}
                    className="relative mt-3 w-full rounded-xl py-2.5 text-sm font-medium text-slate-400 hover:text-slate-600"
                >
                    {t("later")}
                </button>
            </div>
        </div>
    );
}

function IosStep({ number, icon, text }: { number: number; icon: React.ReactNode; text: string }) {
    const digits = useDigits();
    return (
        <li className="flex items-center gap-3 rounded-xl bg-mist p-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                {digits(number)}
            </span>
            <span className="flex-1 leading-6">{text}</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-navy shadow-sm">
                {icon}
            </span>
        </li>
    );
}
