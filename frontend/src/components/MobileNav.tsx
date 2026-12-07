"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, LayoutDashboard, NotebookPen, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "@/i18n/navigation";

const items = [
    { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
    { key: "calendar", href: "/calendar", icon: CalendarDays },
    { key: "classes", href: "/classes", icon: BookOpen },
    { key: "students", href: "/students", icon: Users },
    { key: "notes", href: "/notes", icon: NotebookPen },
] as const;

/** The bar at the bottom of the screen on phones, within thumb reach. */
export default function MobileNav() {
    const t = useTranslations("Navigation");
    const pathname = usePathname().replace(/^\/(fa|en)(?=\/|$)/, "") || "/";
    const reduceMotion = useReducedMotion();

    return (
        <nav
            aria-label={t("mainMenu")}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
            <ul className="mx-auto flex max-w-lg">
                {items.map(({ key, href, icon: Icon }) => {
                    const active = pathname === href || pathname.startsWith(`${href}/`);
                    return (
                        <li key={key} className="flex-1">
                            <Link
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${active ? "text-navy" : "text-slate-400"}`}
                            >
                                <span
                                    className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${active ? "text-mint-dark" : ""}`}
                                >
                                    {/* The green pill slides from the old tab to the new one */}
                                    {active && (
                                        <motion.span
                                            layoutId="mobile-nav-pill"
                                            className="absolute inset-0 rounded-full bg-mint/15"
                                            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                                        />
                                    )}
                                    <motion.span
                                        key={active ? "on" : "off"}
                                        className="relative"
                                        initial={active && !reduceMotion ? { scale: 0.6, y: 4 } : false}
                                        animate={{ scale: 1, y: 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 15 }}
                                    >
                                        <Icon size={21} strokeWidth={active ? 2.3 : 1.8} />
                                    </motion.span>
                                </span>
                                {t(key)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
