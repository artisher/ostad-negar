import { timeToMinutes } from "./storage";

/** The rows of the week calendar, in minutes since midnight; together they are the teaching day (8 to 23). */
export const DAY_ROWS = [
    { key: "morning", from: 8 * 60, to: 12 * 60 },
    { key: "afternoon", from: 12 * 60, to: 17 * 60 },
    { key: "evening", from: 17 * 60, to: 23 * 60 },
] as const;

/** Shorter breaks between classes are not worth showing as free time. */
const MIN_GAP = 45;

export type Gap = { from: number; to: number };

/** The free time between two moments of a day that has these classes. */
export function freeGaps(sessions: { start: string; end: string }[], from: number, to: number): Gap[] {
    const gaps: Gap[] = [];
    let free = from;
    const add = (until: number) => {
        if (until - free >= MIN_GAP) gaps.push({ from: free, to: until });
    };

    [...sessions]
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start))
        .forEach((session) => {
            add(Math.min(timeToMinutes(session.start), to));
            free = Math.max(free, timeToMinutes(session.end));
        });
    add(to);
    return gaps;
}

/** The row a class belongs to, by its start. */
export function rowOf(start: string) {
    const minutes = timeToMinutes(start);
    return minutes < DAY_ROWS[0].to ? "morning" : minutes < DAY_ROWS[1].to ? "afternoon" : "evening";
}

/** 510 -> "08:30" */
export function minutesToTime(minutes: number) {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
