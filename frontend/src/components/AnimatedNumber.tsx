"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

/** A number that counts up to its value (and to each new value) instead of jumping. */
export default function AnimatedNumber({ value, locale }: { value: number; locale: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const previous = useRef(0);
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const format = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US");

        if (reduceMotion) {
            element.textContent = format.format(value);
            previous.current = value;
            return;
        }

        const controls = animate(previous.current, value, {
            duration: 0.9,
            ease: [0.2, 0.7, 0.2, 1],
            onUpdate: (latest) => {
                element.textContent = format.format(Math.round(latest));
            },
        });
        previous.current = value;
        return () => controls.stop();
    }, [value, locale, reduceMotion]);

    return <span ref={ref}>{new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US").format(0)}</span>;
}
