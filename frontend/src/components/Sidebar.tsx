
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { logout } from "@/lib/storage";
import { useAppData } from "@/lib/useAppData";
import { usePathname } from "next/navigation";
import {
    motion,
    LayoutGroup,
    useReducedMotion,
} from "motion/react";

import {
    LayoutDashboard,
    CalendarDays,
    Users,
    BookOpen,
    NotebookPen,
    Settings,
    GraduationCap,
    ChevronLeft,
    LogOut,
    CreditCard,
    ShieldCheck,
} from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";

const navigationItems = [
    { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
    { key: "calendar", href: "/calendar", icon: CalendarDays },
    { key: "students", href: "/students", icon: Users },
    { key: "classes", href: "/classes", icon: BookOpen },
    { key: "notes", href: "/notes", icon: NotebookPen },
    { key: "subscription", href: "/subscription", icon: CreditCard },
] as const;

const adminItem = { key: "admin", href: "/admin", icon: ShieldCheck } as const;

export default function Sidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
    const t = useTranslations("Navigation");
    const rawPathname = usePathname();
    const shouldReduceMotion = useReducedMotion();
    const { user } = useAppData();
    // The admin panel link is only shown to admins (the server checks too)
    const items = user?.isAdmin ? [...navigationItems, adminItem] : navigationItems;

    const pathname =
        rawPathname.replace(/^\/(fa|en)(?=\/|$)/, "") || "/";

    const isActive = (href: string) =>
        pathname === href || pathname.startsWith(`${href}/`);

    const itemVariants = {
        hidden: {
            opacity: shouldReduceMotion ? 1 : 0,
            y: shouldReduceMotion ? 0 : -16,
        },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                type: "spring" as const,
                stiffness: 180,
                damping: 20,
            },
        },
    };

    return (
        <aside className="keep-colors flex h-dvh w-[260px] shrink-0 flex-col overflow-hidden bg-navy px-5 py-6 text-white">

            {/* Brand */}
            <Link
                href="/dashboard"
                onClick={onNavigate}
                className="mb-12 flex items-center gap-3 px-2"
            >
                <motion.div
                    whileHover={
                        shouldReduceMotion
                            ? undefined
                            : { scale: 1.1, rotate: -8 }
                    }
                    transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 12,
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-navy shadow-lg shadow-black/20"
                >
                    <GraduationCap size={24} />
                </motion.div>

                <div>
                    <h1 className="text-lg font-bold">{t("brand")}</h1>
                    <p className="text-[11px] text-white/45">OstadNegar</p>
                </div>
            </Link>

            {/* Main Navigation */}
            <div className="mb-3 px-3 text-[10px] font-bold tracking-wider text-white/35">
                {t("mainMenu")}
            </div>

            <LayoutGroup id="sidebar-navigation">
                <motion.nav
                    initial="hidden"
                    animate="visible"
                    variants={{
                        hidden: {},
                        visible: {
                            transition: {
                                delayChildren: shouldReduceMotion ? 0 : 0.15,
                                staggerChildren: shouldReduceMotion ? 0 : 0.18,
                            },
                        },
                    }}
                    className="flex flex-1 flex-col gap-1.5"
                >
                    {items.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);

                        return (
                            <motion.div
                                key={item.href}
                                variants={itemVariants}
                            >
                                <Link
                                    href={item.href}
                                    onClick={onNavigate}
                                    aria-current={active ? "page" : undefined}
                                    className={`group relative flex items-center justify-between overflow-hidden rounded-xl px-3 py-3.5 text-sm transition-colors duration-200 ${
                                        active
                                            ? "font-semibold text-navy"
                                            : "text-white/65 hover:bg-white/10 hover:text-white"
                                    }`}
                                >
                                    {/* Animated Active Background */}
                                    {active && (
                                        <motion.span
                                            layoutId="sidebar-active-background"
                                            className="absolute inset-0 rounded-xl bg-white shadow-lg shadow-black/15"
                                            transition={{
                                                type: "spring",
                                                stiffness: 220,
                                                damping: 28,
                                                mass: 1,
                                            }}
                                        />
                                    )}

                                    <span className="relative z-10 flex items-center gap-3">
                                        <motion.span
                                            className="flex"
                                            whileHover={
                                                shouldReduceMotion
                                                    ? undefined
                                                    : {
                                                        scale: 1.2,
                                                        rotate: -8,
                                                    }
                                            }
                                            transition={{
                                                type: "spring",
                                                stiffness: 300,
                                                damping: 12,
                                            }}
                                        >
                                            <Icon
                                                size={19}
                                                strokeWidth={active ? 2.2 : 1.8}
                                            />
                                        </motion.span>

                                        {t(item.key)}
                                    </span>

                                    {active && (
                                        <motion.span
                                            initial={
                                                shouldReduceMotion
                                                    ? false
                                                    : { opacity: 0, x: -8 }
                                            }
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{
                                                duration: 0.25,
                                                ease: "easeOut",
                                            }}
                                            className="relative z-10 flex items-center gap-2"
                                        >
                                            <span className="h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_8px_rgba(20,199,139,0.7)]" />
                                            <ChevronLeft size={16} className="ltr:rotate-180" />
                                        </motion.span>
                                    )}
                                </Link>
                            </motion.div>
                        );
                    })}
                </motion.nav>
            </LayoutGroup>

            {/* Bottom Navigation */}
            <motion.div
                initial={
                    shouldReduceMotion ? false : { opacity: 0, y: 15 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    delay: shouldReduceMotion ? 0 : 0.9,
                    duration: 0.45,
                    ease: "easeOut",
                }}
                className="border-t border-white/10 pt-5"
            >
                <Link
                    href="/settings"
                    onClick={onNavigate}
                    aria-current={isActive("/settings") ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-all duration-200 ${
                        isActive("/settings")
                            ? "bg-white font-semibold text-navy"
                            : "text-white/65 hover:bg-white/10 hover:text-white"
                    }`}
                >
                    <Settings size={19} />
                    {t("settings")}
                </Link>

                {/* Phones: the header has no room for it, so the language switch lives here */}
                {onNavigate && (
                    <div className="sm:hidden">
                        <LanguageSwitcher className="w-full gap-3 py-3 font-normal text-white/65 hover:bg-white/10 hover:text-white" />
                    </div>
                )}

                <LogoutButton label={t("logout")} busyLabel={t("loggingOut")} />

            </motion.div>
        </aside>
    );
}

function LogoutButton({ label, busyLabel }: { label: string; busyLabel: string }) {
    const locale = useLocale();
    const [isBusy, setIsBusy] = useState(false);

    async function handleLogout() {
        setIsBusy(true);
        try {
            await logout();
        } finally {
            // A full page load, so nothing of the signed-in app stays in memory
            window.location.replace(`/${locale}/login`);
        }
    }

    return (
        <button
            type="button"
            onClick={handleLogout}
            disabled={isBusy}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-red-300/80 transition-colors hover:bg-red-400/10 hover:text-red-300 disabled:opacity-50"
        >
            <LogOut size={19} />
            {isBusy ? busyLabel : label}
        </button>
    );
}
