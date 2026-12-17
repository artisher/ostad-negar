/** "آذر ۱۴۰۵" / "December 2026". Month first: Intl puts the Persian year before the month. */
export function monthTitle(date: Date, calendarLocale: string) {
    const part = (type: "month" | "year", style: "long" | "numeric") =>
        new Intl.DateTimeFormat(calendarLocale, { [type]: style })
            .formatToParts(date)
            .find((piece) => piece.type === type)?.value;
    return `${part("month", "long")} ${part("year", "numeric")}`;
}
