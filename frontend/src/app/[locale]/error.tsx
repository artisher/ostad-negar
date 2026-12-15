"use client";

import ErrorScreen from "@/components/ErrorScreen";

// The website, login or sign-up pages broke.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return <ErrorScreen error={error} reset={reset} homeHref="/" fullPage />;
}
