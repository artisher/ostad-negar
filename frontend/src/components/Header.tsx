"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Bell, BookOpen, NotebookPen, Search, Menu, X, UserRound } from "lucide-react";
import Sidebar from "./Sidebar";
import LanguageSwitcher from "./LanguageSwitcher";
import { Link } from "@/i18n/navigation";
import { useDigits } from "@/lib/digits";
import { useAppData, useToday } from "@/lib/useAppData";
import Avatar from "./Avatar";
import { useLanguageName } from "./LanguageField";
import { getSessionsForDate, isSessionCancelled, isSessionCompleted } from "@/lib/storage";

export default function Header() {
    const t = useTranslations("Header");
    const languageName = useLanguageName();
    const digits = useDigits();
    const shouldReduceMotion = useReducedMotion();
    const pathname = usePathname();
    const { user, students, classes, notes, settings, version } = useAppData();
    const today = useToday();

    // The menu remembers the page it was opened on, so it closes by itself
    // once the teacher navigates somewhere else.
    const [menuOpenedOn, setMenuOpenedOn] = useState<string | null>(null);
    const isMenuOpen = menuOpenedOn === pathname;

    const [query, setQuery] = useState("");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    // Phones: the search box opens over the header from a button
    const [isMobileSearch, setIsMobileSearch] = useState(false);
    const [isBellOpen, setIsBellOpen] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const bellRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setMenuOpenedOn(null);
            setIsSearchOpen(false);
            setIsMobileSearch(false);
            setIsBellOpen(false);
        };
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!searchRef.current?.contains(target)) setIsSearchOpen(false);
            if (!bellRef.current?.contains(target)) setIsBellOpen(false);
        };

        window.addEventListener("keydown", onKey);
        window.addEventListener("pointerdown", onPointerDown);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("pointerdown", onPointerDown);
        };
    }, []);

    const results = useMemo(() => {
        const text = query.trim().toLowerCase();
        if (!text) return { students: [], classes: [], notes: [] };

        return {
            students: students
                .filter(
                    (student) =>
                        student.name.toLowerCase().includes(text) ||
                        student.phone.replace(/\s/g, "").includes(text.replace(/\s/g, ""))
                )
                .slice(0, 5),
            classes: classes
                .filter((item) => item.name.toLowerCase().includes(text) || item.book.toLowerCase().includes(text))
                .slice(0, 5),
            notes: notes
                .filter((note) => note.title.toLowerCase().includes(text) || note.body.toLowerCase().includes(text))
                .slice(0, 5),
        };
    }, [query, students, classes, notes]);

    // Today's classes that don't have a lesson report yet
    const unreported = useMemo(
        () =>
            today
                ? getSessionsForDate(classes, today).filter(
                      (session) => !isSessionCompleted(session) && !isSessionCancelled(session)
                  )
                : [],
        // version changes whenever a lesson is saved
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [classes, today, version]
    );

    const teacherName = settings.teacherName.trim() || t("teacherFallback");

    function closeSearch() {
        setIsSearchOpen(false);
        setIsMobileSearch(false);
        setQuery("");
    }

    const entrance = {
        hidden: { opacity: shouldReduceMotion ? 1 : 0, y: shouldReduceMotion ? 0 : -12 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { duration: shouldReduceMotion ? 0 : 0.5, ease: "easeOut" as const },
        },
    };

    return (
        <>
            {isMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
                    <div className="anim-fade absolute inset-0 bg-slate-950/50" onClick={() => setMenuOpenedOn(null)} />
                    <div className="anim-slide-in absolute inset-y-0 start-0 shadow-2xl">
                        <Sidebar onNavigate={() => setMenuOpenedOn(null)} />
                        <button
                            type="button"
                            onClick={() => setMenuOpenedOn(null)}
                            aria-label={t("closeMenu")}
                            className="absolute end-3 top-3 rounded-xl p-2 text-white/80 hover:bg-white/10"
                        >
                            <X size={22} />
                        </button>
                    </div>
                </div>
            )}

            <motion.header
                initial="hidden"
                animate="visible"
                variants={entrance}
                className="sticky top-0 z-30 flex h-[76px] shrink-0 items-center justify-between gap-3 border-b border-edge bg-white/95 px-5 shadow-[0_1px_3px_rgba(11,31,59,0.03)] backdrop-blur-md md:px-8"
            >
                {/* Start: menu + search */}
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        aria-label={t("openMenu")}
                        aria-expanded={isMenuOpen}
                        onClick={() => setMenuOpenedOn(pathname)}
                        className="rounded-xl p-2 text-navy transition hover:bg-canvas lg:hidden"
                    >
                        <Menu size={21} />
                    </button>

                    <button
                        type="button"
                        aria-label={t("search")}
                        onClick={() => {
                            // Show the box first, then focus it in the same tap so the phone keyboard opens
                            flushSync(() => {
                                setIsMobileSearch(true);
                                setIsSearchOpen(true);
                            });
                            searchInput.current?.focus();
                        }}
                        className="rounded-xl p-2 text-navy transition hover:bg-canvas sm:hidden"
                    >
                        <Search size={21} />
                    </button>

                    <div
                        ref={searchRef}
                        className={`group sm:relative sm:block ${isMobileSearch ? "fixed inset-x-0 top-0 z-40 flex h-[76px] items-center gap-2 bg-white px-4 shadow-md" : "relative hidden"}`}
                    >
                        <Search
                            size={18}
                            className="pointer-events-none absolute start-7 top-1/2 -translate-y-1/2 text-slate-400 transition-colors duration-200 group-focus-within:text-mint sm:start-3"
                        />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setIsSearchOpen(true);
                            }}
                            onFocus={() => setIsSearchOpen(true)}
                            ref={searchInput}
                            placeholder={t("searchHint")}
                            aria-label={t("search")}
                            className="h-10 w-full min-w-0 flex-1 rounded-xl border border-edge bg-mist ps-10 pe-4 text-sm text-navy outline-none transition-all duration-300 placeholder:text-slate-400 hover:border-edge sm:w-64 sm:flex-none sm:focus:w-72 focus:border-mint focus:bg-white focus:ring-4 focus:ring-mint/10"
                        />

                        {isMobileSearch && (
                            <button
                                type="button"
                                onClick={closeSearch}
                                aria-label={t("closeSearch")}
                                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 sm:hidden"
                            >
                                <X size={21} />
                            </button>
                        )}

                        {isSearchOpen && query.trim() && (
                            <div className="anim-drop absolute inset-x-4 top-[70px] z-40 overflow-hidden rounded-xl border border-edge bg-white shadow-xl sm:inset-x-auto sm:start-0 sm:top-12 sm:w-80">
                                {results.students.length === 0 && results.classes.length === 0 && results.notes.length === 0 ? (
                                    <p className="p-4 text-sm text-slate-500">{t("noResults")}</p>
                                ) : (
                                    <div className="max-h-96 overflow-y-auto py-2">
                                        {results.students.length > 0 && (
                                            <SearchGroup title={t("studentsGroup")}>
                                                {results.students.map((student) => (
                                                    <SearchResult
                                                        key={student.id}
                                                        href={`/students/${student.id}`}
                                                        icon={<UserRound size={16} />}
                                                        title={student.name}
                                                        detail={`${languageName(student.language)} · ${student.level}`}
                                                        onSelect={closeSearch}
                                                    />
                                                ))}
                                            </SearchGroup>
                                        )}
                                        {results.classes.length > 0 && (
                                            <SearchGroup title={t("classesGroup")}>
                                                {results.classes.map((item) => (
                                                    <SearchResult
                                                        key={item.id}
                                                        href={`/classes#class-${item.id}`}
                                                        icon={<BookOpen size={16} />}
                                                        title={item.name}
                                                        detail={`${languageName(item.language)} · ${item.level}`}
                                                        onSelect={closeSearch}
                                                    />
                                                ))}
                                            </SearchGroup>
                                        )}
                                        {results.notes.length > 0 && (
                                            <SearchGroup title={t("notesGroup")}>
                                                {results.notes.map((note) => (
                                                    <SearchResult
                                                        key={note.id}
                                                        href={`/notes#note-${note.id}`}
                                                        icon={<NotebookPen size={16} />}
                                                        title={note.title || note.body.slice(0, 40)}
                                                        detail={note.body.slice(0, 60)}
                                                        onSelect={closeSearch}
                                                    />
                                                ))}
                                            </SearchGroup>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* End: language, notifications, profile */}
                <div className="flex items-center gap-2 md:gap-4">
                    {/* On phones the language switch is in the menu, to leave room here */}
                    <div className="hidden sm:block">
                        <LanguageSwitcher className="text-ink hover:bg-canvas hover:text-navy" />
                    </div>

                    <div ref={bellRef} className="relative">
                        <button
                            type="button"
                            aria-label={t("notifications")}
                            aria-expanded={isBellOpen}
                            onClick={() => setIsBellOpen((open) => !open)}
                            className="relative rounded-xl p-2.5 text-ink transition-colors hover:bg-canvas hover:text-navy"
                        >
                            <Bell size={20} strokeWidth={1.8} className={unreported.length > 0 ? "anim-ring" : undefined} />
                            {unreported.length > 0 && (
                                <span className="anim-pop absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-[#FFFFFF] ring-2 ring-white">
                                    {digits(unreported.length)}
                                </span>
                            )}
                        </button>

                        {isBellOpen && (
                            <div className="anim-drop absolute end-0 top-12 z-40 w-72 overflow-hidden rounded-xl border border-edge bg-white shadow-xl">
                                <p className="border-b border-line px-4 py-3 text-sm font-bold text-navy">
                                    {t("notificationsTitle")}
                                </p>
                                {unreported.length === 0 ? (
                                    <p className="p-4 text-sm text-slate-500">{t("noNotifications")}</p>
                                ) : (
                                    <div className="max-h-80 overflow-y-auto py-1">
                                        {unreported.map((session) => {
                                            const item = classes.find((c) => c.id === session.classId);
                                            return (
                                                <Link
                                                    key={session.key}
                                                    href="/dashboard"
                                                    onClick={() => setIsBellOpen(false)}
                                                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-slate-50"
                                                >
                                                    <span className="truncate font-medium text-navy">{item?.name}</span>
                                                    <span dir="ltr" className="shrink-0 text-xs text-slate-500">
                                                        {digits(`${session.start} – ${session.end}`)}
                                                    </span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="hidden h-8 w-px bg-edge sm:block" />

                    <Link
                        href="/settings"
                        aria-label={t("settingsLink")}
                        title={t("settingsLink")}
                        className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-mist"
                    >
                        <Avatar user={user} className="h-10 w-10 text-sm" />
                        <span className="hidden text-start md:block">
                            <span className="block text-sm font-semibold text-navy">{teacherName}</span>
                            <span className="mt-0.5 block text-xs text-slate-400">{t("teacherAccount")}</span>
                        </span>
                    </Link>
                </div>
            </motion.header>
        </>
    );
}

function SearchGroup({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="py-1">
            <p className="px-4 pb-1 pt-2 text-[11px] font-bold text-slate-400">{title}</p>
            {children}
        </div>
    );
}

function SearchResult({
    href,
    icon,
    title,
    detail,
    onSelect,
}: {
    href: string;
    icon: React.ReactNode;
    title: string;
    detail: string;
    onSelect: () => void;
}) {
    return (
        <Link href={href} onClick={onSelect} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-soft text-navy">
                {icon}
            </span>
            <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-navy">{title}</span>
                <span className="block text-xs text-slate-500">{detail}</span>
            </span>
        </Link>
    );
}
