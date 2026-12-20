"use client";

import { useSyncExternalStore } from "react";

/** "expanded": rows for the parts of the day, with the free time; "compact": only the classes. */
export type CalendarSize = "expanded" | "compact";

const KEY = "ostadnegar-calendar-size";
const CHANGED = "ostadnegar-calendar-size-changed";
// For browsers that don't allow saving: the choice still counts for this visit
let unsaved: CalendarSize | null = null;

function read(): CalendarSize {
    try {
        return (unsaved ?? localStorage.getItem(KEY)) === "compact" ? "compact" : "expanded";
    } catch {
        return unsaved ?? "expanded";
    }
}

export function setCalendarSize(size: CalendarSize) {
    try {
        localStorage.setItem(KEY, size);
        unsaved = null;
    } catch {
        unsaved = size;
    }
    window.dispatchEvent(new Event(CHANGED));
}

function subscribe(listener: () => void) {
    window.addEventListener(CHANGED, listener);
    window.addEventListener("storage", listener);
    return () => {
        window.removeEventListener(CHANGED, listener);
        window.removeEventListener("storage", listener);
    };
}

/** The size this teacher picked on this device. */
export function useCalendarSize() {
    return useSyncExternalStore(subscribe, read, () => "expanded" as CalendarSize);
}
