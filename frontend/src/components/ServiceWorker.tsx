"use client";

import { useEffect } from "react";

/** Registers the small service worker (public/sw.js) in production builds. */
export default function ServiceWorker() {
    useEffect(() => {
        if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
            // The app works the same without it
        });
    }, []);
    return null;
}
