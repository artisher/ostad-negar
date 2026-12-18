"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
    DATA_CHANGED_EVENT,
    getLoadError,
    getLocalDateString,
    getState,
    loadAll,
    parseLocalDate,
    type Lesson,
    type Note,
    type Student,
    type Subscription,
    type TeachingClass,
    type User,
} from "./storage";

type AppData = {
    user: User | null;
    subscription: Subscription | null;
    students: Student[];
    classes: TeachingClass[];
    lessons: Lesson[];
    notes: Note[];
    settings: { teacherName: string };
    isLoaded: boolean;
    /** Why loading failed (e.g. "network"); the dashboard then offers to try again. */
    loadError: string | null;
    /** Goes up on every change, so memos that read lessons can refresh. */
    version: number;
};

const EMPTY: AppData = {
    user: null,
    subscription: null,
    students: [],
    classes: [],
    lessons: [],
    notes: [],
    settings: { teacherName: "" },
    isLoaded: false,
    loadError: null,
    version: 0,
};

// One shared snapshot for every component, rebuilt only after a change,
// so React sees the same object until something actually changes.
let snapshot: AppData = EMPTY;
let snapshotOf: ReturnType<typeof getState> | undefined;
let snapshotError: string | null = null;
let version = 0;
const listeners = new Set<() => void>();

function handleChange() {
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener(DATA_CHANGED_EVENT, handleChange);
    listeners.add(listener);
    // First use on this page: fetch the data from the server
    if (!getState()) void loadAll();

    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener(DATA_CHANGED_EVENT, handleChange);
    };
}

function getSnapshot(): AppData {
    const state = getState();
    const loadError = getLoadError();
    if (state !== snapshotOf || loadError !== snapshotError) {
        snapshotOf = state;
        snapshotError = loadError;
        version += 1;
        snapshot = state
            ? {
                ...state,
                settings: { teacherName: state.user.name },
                isLoaded: true,
                loadError: null,
                version,
            }
            : { ...EMPTY, loadError, version };
    }
    return snapshot;
}

function getServerSnapshot() {
    return EMPTY;
}

/** The logged-in teacher's data from the server, refreshed after every change. */
export function useAppData() {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ---------- Today's date ----------

function subscribeToDay(listener: () => void) {
    // Check once a minute so the app rolls over to the new day at midnight.
    const timer = window.setInterval(listener, 60_000);
    window.addEventListener("focus", listener);
    return () => {
        window.clearInterval(timer);
        window.removeEventListener("focus", listener);
    };
}

const getTodayKey = () => getLocalDateString(new Date());
const getNoTodayKey = () => null;

/**
 * Today's date in the teacher's own time zone, or null while the page is
 * rendered on the server (where "today" would be the build or server date).
 */
export function useToday() {
    const key = useSyncExternalStore(subscribeToDay, getTodayKey, getNoTodayKey);
    return useMemo(() => (key ? parseLocalDate(key) : null), [key]);
}

/** True once the given ISO time has passed by this device's clock (checked every minute). */
export function useHasPassed(until: string | null) {
    return useSyncExternalStore(
        subscribeToDay,
        () => until !== null && Date.parse(until) <= Date.now(),
        () => false
    );
}

// ---------- The time now ----------

const getMinuteKey = () => Math.floor(Date.now() / 60_000);

/** Minutes since midnight, refreshed every minute; null on the server. */
export function useNowMinutes() {
    const key = useSyncExternalStore(subscribeToDay, getMinuteKey, getNoTodayKey);
    if (key === null) return null;
    const now = new Date(key * 60_000);
    return now.getHours() * 60 + now.getMinutes();
}
