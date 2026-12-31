"use client";

import { useLocale, useTranslations } from "next-intl";
import { localDigits } from "@/lib/site";

const two = (value: number) => String(value).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, hour) => two(hour));
const MINUTES = Array.from({ length: 12 }, (_, step) => two(step * 5));

/**
 * Picks a time from 00:00 to 23:55. The browser's own time field shows AM/PM
 * depending on the computer's language, so this is always 24-hour.
 */
export default function TimeSelect({
    label,
    value,
    onChange,
    invalid = false,
    hideLabel = false,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    invalid?: boolean;
    /** Only for screen readers, when the row already says what it is */
    hideLabel?: boolean;
}) {
    const t = useTranslations("Classes");
    const locale = useLocale();
    const [hour, minute] = value.split(":");
    // Times saved before (like 10:07) stay choosable
    const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();
    const style = "form-select !ps-2 !pe-6 text-center font-semibold tabular-nums";

    return (
        <div role="group" aria-label={label}>
            {!hideLabel && <p className="mb-2 text-sm font-medium text-navy">{label}</p>}
            <div dir="ltr" className="flex items-center gap-1.5">
                <select
                    value={hour}
                    onChange={(event) => onChange(`${event.target.value}:${minute}`)}
                    aria-label={`${label}: ${t("hour")}`}
                    aria-invalid={invalid}
                    className={style}
                >
                    {HOURS.map((item) => (
                        <option key={item} value={item}>
                            {localDigits(item, locale)}
                        </option>
                    ))}
                </select>
                <span className="font-bold text-navy">:</span>
                <select
                    value={minute}
                    onChange={(event) => onChange(`${hour}:${event.target.value}`)}
                    aria-label={`${label}: ${t("minute")}`}
                    aria-invalid={invalid}
                    className={style}
                >
                    {minutes.map((item) => (
                        <option key={item} value={item}>
                            {localDigits(item, locale)}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}
