"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, Rocket, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAppData } from "@/lib/useAppData";
import { useDigits } from "@/lib/digits";

const HIDDEN_KEY = "ostadnegar-onboarding-hidden";

function isHidden() {
    try {
        return localStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
        return false;
    }
}

/**
 * A short "getting started" list for new teachers. It disappears by itself
 * once every step is done, and the ✕ hides it for good.
 */
export default function Onboarding() {
    const t = useTranslations("Onboarding");
    const digits = useDigits();
    const { user, students, classes, lessons } = useAppData();
    const [hidden, setHidden] = useState(isHidden);

    const steps = [
        { key: "name", done: Boolean(user?.name.trim()), href: "/settings" },
        { key: "student", done: students.length > 0, href: "/students" },
        { key: "class", done: classes.some((item) => item.schedule.length > 0), href: "/classes" },
        { key: "report", done: lessons.length > 0, href: "/dashboard" },
    ] as const;
    const doneCount = steps.filter((step) => step.done).length;

    if (hidden || doneCount === steps.length) return null;

    function hide() {
        try {
            localStorage.setItem(HIDDEN_KEY, "1");
        } catch {
            // nothing to do
        }
        setHidden(true);
    }

    return (
        <section className="anim-rise rounded-2xl border border-mint/30 bg-gradient-to-br from-mint/10 to-white p-5">
            <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-on-mint">
                    <Rocket size={19} />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-navy">{t("title")}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        {t("progress", { done: digits(doneCount), total: digits(steps.length) })}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={hide}
                    aria-label={t("hide")}
                    title={t("hide")}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-600"
                >
                    <X size={18} />
                </button>
            </div>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
                <div
                    className="h-full rounded-full bg-mint transition-all duration-500"
                    style={{ width: `${(doneCount / steps.length) * 100}%` }}
                />
            </div>

            <ol className="mt-4 grid gap-2 sm:grid-cols-2">
                {steps.map((step, index) => (
                    <li key={step.key}>
                        <Link
                            href={step.href}
                            className={`flex items-center gap-3 rounded-xl border bg-white p-3 text-sm transition ${step.done ? "border-transparent text-slate-400" : "border-line text-navy hover:border-navy"}`}
                        >
                            <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${step.done ? "bg-mint text-on-mint" : "bg-soft text-navy"}`}
                            >
                                {step.done ? <Check size={15} strokeWidth={3} className="anim-check" /> : digits(index + 1)}
                            </span>
                            <span className={`flex-1 ${step.done ? "line-through" : "font-medium"}`}>{t(step.key)}</span>
                            {!step.done && <ChevronLeft size={16} className="text-slate-400 ltr:rotate-180" />}
                        </Link>
                    </li>
                ))}
            </ol>
        </section>
    );
}
