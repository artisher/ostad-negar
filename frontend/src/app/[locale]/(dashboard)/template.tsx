"use client";

import { motion, useReducedMotion } from "motion/react";

// A template mounts again on every page change, so each page glides in.
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
    const reduceMotion = useReducedMotion();

    return (
        <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 140, damping: 22 }}
        >
            {children}
        </motion.div>
    );
}
