"use client";

import { useLocale } from "next-intl";
import { localDigits } from "./site";

/** Returns a function that writes numbers in the page's own digits (۱۲۳ on Persian pages). */
export function useDigits() {
    const locale = useLocale();
    return (value: string | number | null | undefined) => localDigits(String(value ?? ""), locale);
}
