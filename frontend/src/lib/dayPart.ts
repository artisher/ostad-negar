export type DayPart = "morning" | "afternoon" | "evening" | "night";

/** The part of the day a class starts in ("HH:MM"), which gives it its colours. */
export function dayPartOf(start: string): DayPart {
    const hour = Number(start.slice(0, 2));
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 19) return "evening";
    return "night";
}
