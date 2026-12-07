"use client";

import { useTheme } from "@/lib/theme";

/** Keeps "auto" in step with the device while the app is open. */
export default function ThemeSync() {
    useTheme();
    return null;
}
