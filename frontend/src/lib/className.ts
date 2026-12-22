import { localDigits } from "./site";
import { WEEK_DAYS_FROM_SATURDAY, timeToMinutes, type ClassType, type ScheduleItem } from "./storage";

const MAX_LENGTH = 100;

type ClassDetails = {
    type: ClassType;
    language: string;
    level: string;
    schedule: ScheduleItem[];
};

type Words = {
    /** "Group {subject}" and "Private class {subject}" */
    group: (subject: string) => string;
    private: (subject: string) => string;
    weekday: (day: string) => string;
};

/** "Saturday and Tuesday 17:00", or each day with its own time when they differ. */
function describeSchedule(schedule: ScheduleItem[], words: Words, locale: string) {
    const slots = [...schedule].sort(
        (a, b) =>
            WEEK_DAYS_FROM_SATURDAY.indexOf(a.day) - WEEK_DAYS_FROM_SATURDAY.indexOf(b.day) ||
            timeToMinutes(a.start) - timeToMinutes(b.start)
    );
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    const sameTime = slots.every((slot) => slot.start === slots[0].start);

    return sameTime && slots.length > 0
        ? `${list.format(slots.map((slot) => words.weekday(slot.day)))} ${localDigits(slots[0].start, locale)}`
        : list.format(slots.map((slot) => `${words.weekday(slot.day)} ${localDigits(slot.start, locale)}`));
}

/**
 * The names we would give a class, the preferred one first. The second one also
 * has the days, for a student's second class with the same language and level.
 * Both tell the teacher who or when, so names don't repeat.
 *
 * The API relies on "<student> · " at the start when a student is renamed.
 */
export function automaticClassNames(item: ClassDetails, studentName: string, words: Words, locale: string) {
    const subject = `${item.language} ${item.level}`.trim();
    const times = describeSchedule(item.schedule, words, locale);
    const join = (...parts: string[]) => parts.filter(Boolean).join(" · ").slice(0, MAX_LENGTH).trim();

    if (item.type === "private" && studentName) {
        return [join(studentName, subject), join(studentName, subject, times)];
    }
    return [join(item.type === "group" ? words.group(subject) : words.private(subject), times)];
}
