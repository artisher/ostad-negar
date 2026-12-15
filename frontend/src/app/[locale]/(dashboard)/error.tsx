"use client";

import ErrorScreen from "@/components/ErrorScreen";

// A page inside the dashboard broke: the sidebar and header stay, only the page shows this.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return <ErrorScreen error={error} reset={reset} homeHref="/dashboard" />;
}
