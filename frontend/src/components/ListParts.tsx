"use client";

import { useTranslations } from "next-intl";
import { Plus, SlidersHorizontal } from "lucide-react";

/**
 * The round "+" button that floats above the bottom bar on phones, so adding
 * is always one tap away and the list starts higher on the screen.
 * On wider screens the page shows its normal "Add ..." button instead.
 */
export function AddFab({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className="anim-pop fixed end-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-white shadow-lg shadow-navy/30 transition active:scale-95 sm:hidden"
            style={{ bottom: "calc(5.75rem + env(safe-area-inset-bottom))" }}
        >
            <Plus size={26} />
        </button>
    );
}

/** The summary chips: one row that scrolls sideways on phones, wrapping on wider screens. */
export function SummaryStrip({ children }: { children: React.ReactNode }) {
    return (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            {children}
        </div>
    );
}

/** One chip in SummaryStrip, e.g. "۱۰ کل دانشجوها". */
export function SummaryCard({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) {
    return (
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white py-1.5 pe-3.5 ps-2 text-xs text-slate-600">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-soft text-navy">{icon}</span>
            <span className="font-bold text-navy">{value}</span>
            {title}
        </div>
    );
}

/**
 * Phones only: shows or hides the filter menus under the search box.
 * A dot shows when a filter is on, so a shorter list is never a surprise.
 */
export function FilterToggle({ open, onToggle, active }: { open: boolean; onToggle: () => void; active: boolean }) {
    const t = useTranslations("Common");
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={t("filters")}
            title={t("filters")}
            className={`relative flex w-12 shrink-0 items-center justify-center rounded-xl border transition sm:hidden ${
                open ? "border-navy bg-navy text-white" : "border-line bg-white text-navy"
            }`}
        >
            <SlidersHorizontal size={18} />
            {active && !open && <span className="absolute end-2 top-2 h-2 w-2 rounded-full bg-mint" />}
        </button>
    );
}
