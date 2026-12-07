"use client";

import { useEffect } from "react";

/**
 * After a search result link like /notes#note-5, scrolls to that item once the
 * data has loaded and makes it glow for a moment. `alternates` gives other ids
 * to try (e.g. the phone card when the desktop table row is hidden).
 */
export function useHashTarget(ready: boolean, alternates: (id: string) => string[] = () => []) {
    useEffect(() => {
        if (!ready) return;

        const go = () => {
            const id = decodeURIComponent(window.location.hash.slice(1));
            if (!id) return;
            const element = [id, ...alternates(id)]
                .map((candidate) => document.getElementById(candidate))
                .find((candidate) => candidate && candidate.offsetParent !== null);
            if (!element) return;
            element.scrollIntoView({ block: "center", behavior: "smooth" });
            element.classList.remove("flash");
            // Restart the glow even when the same item is picked twice
            void element.offsetWidth;
            element.classList.add("flash");
        };

        go();
        window.addEventListener("hashchange", go);
        return () => window.removeEventListener("hashchange", go);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);
}
