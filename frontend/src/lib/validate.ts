/** Persian and Arabic digits → 0-9. */
export function latinDigits(text: string) {
    return text
        .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

/** Looks like a phone number from any country: 7 to 15 digits, with or without +. */
export function isPhone(text: string) {
    return /^\+?\d{7,15}$/.test(latinDigits(text).replace(/[\s\-().]/g, ""));
}

export function isEmail(text: string) {
    return /^[A-Za-z0-9_'+\-.]+@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/.test(text.trim());
}
