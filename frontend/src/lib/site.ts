/**
 * Contact details shown on the website (contact page, terms, privacy and the
 * footer). Change them here and every page follows.
 */
export const SITE = {
    domain: "ostadnegar.ir",
    /** For tel: links, in international form */
    phone: "+989101935794",
    /** As people read it */
    phoneDisplay: "0910 193 5794",
    email: "mostafaghr12345@gmail.com",
    /** Date the terms and privacy pages were last changed (YYYY-MM-DD) */
    legalUpdated: "2026-12-04",
};

/** 0123 → ۰۱۲۳ for Persian pages. */
export function localDigits(text: string, locale: string) {
    return locale === "fa" ? text.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]) : text;
}
