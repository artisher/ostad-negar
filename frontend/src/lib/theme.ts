"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "auto";

const KEY = "ostadnegar-theme";
const CHANGED = "ostadnegar-theme-changed";

function read(): Theme {
    try {
        const value = localStorage.getItem(KEY);
        return value === "dark" || value === "auto" ? value : "light";
    } catch {
        return "light";
    }
}

/** Puts the "dark" class on <html> for the saved choice (auto follows the phone or computer). */
export function applyTheme(theme: Theme = read()) {
    const dark = theme === "dark" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
}

export function setTheme(theme: Theme) {
    try {
        localStorage.setItem(KEY, theme);
    } catch {
        // still applied for this visit
    }
    applyTheme(theme);
    window.dispatchEvent(new Event(CHANGED));
}

function subscribe(listener: () => void) {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
        applyTheme();
        listener();
    };
    window.addEventListener(CHANGED, listener);
    window.addEventListener("storage", onSystem);
    media.addEventListener("change", onSystem);
    return () => {
        window.removeEventListener(CHANGED, listener);
        window.removeEventListener("storage", onSystem);
        media.removeEventListener("change", onSystem);
    };
}

/** The saved theme choice; "light" while rendering on the server. */
export function useTheme() {
    return useSyncExternalStore(subscribe, read, () => "light" as Theme);
}
