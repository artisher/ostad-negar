"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    AlertTriangle,
    Ban,
    CheckCircle2,
    Clock,
    CreditCard,
    Gift,
    Search,
    ShieldOff,
    TrendingUp,
    UserPlus,
    Users,
    Wallet,
    X,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { toLatinDigits } from "./AuthParts";
import { Link } from "@/i18n/navigation";
import { localDigits } from "@/lib/site";
import { useAppData } from "@/lib/useAppData";
import {
    ApiError,
    grantDays,
    loadAdminOverview,
    type AdminOverview,
    type TeacherStatus,
} from "@/lib/storage";

type Tab = "teachers" | "payments" | "grants";
type Teacher = AdminOverview["teachers"][number];

const STATUS_STYLES: Record<TeacherStatus, string> = {
    paid: "bg-emerald-50 text-emerald-700",
    trial: "bg-blue-50 text-blue-700",
    expired: "bg-red-50 text-red-700",
};

const PAYMENT_STYLES = {
    paid: "bg-emerald-50 text-emerald-700",
    pending: "bg-amber-50 text-amber-800",
    failed: "bg-slate-100 text-slate-600",
};

const PLAN_MONTHS: Record<string, number> = { "1m": 1, "3m": 3, "6m": 6 };

export default function AdminPageContent() {
    const t = useTranslations("Admin");
    const tErrors = useTranslations("Errors");
    const locale = useLocale();
    const { user, isLoaded } = useAppData();

    const [overview, setOverview] = useState<AdminOverview | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const [tab, setTab] = useState<Tab>("teachers");
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<TeacherStatus | "all" | "blocked">("all");
    const [giftFor, setGiftFor] = useState<Teacher | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const isAdmin = user?.isAdmin === true;

    useEffect(() => {
        if (!isAdmin) return;
        loadAdminOverview()
            .then(setOverview)
            .catch((error) => setFailed(error instanceof ApiError ? error.reason : "serverError"));
    }, [isAdmin]);

    const numberFormat = useMemo(() => new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US"), [locale]);
    const dateFormat = useMemo(
        () =>
            new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
                day: "numeric",
                month: "short",
                year: "numeric",
            }),
        [locale]
    );
    const toman = (amount: number) => t("toman", { amount: numberFormat.format(amount) });
    const formatDate = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : "—");

    const teachers = useMemo(() => {
        if (!overview) return [];
        const text = query.trim().toLowerCase();
        return overview.teachers.filter(
            (teacher) =>
                (statusFilter === "all" ||
                    (statusFilter === "blocked" ? teacher.blockedAt !== null : teacher.status === statusFilter)) &&
                (!text || teacher.name.toLowerCase().includes(text) || teacher.phone.includes(text))
        );
    }, [overview, query, statusFilter]);

    if (isLoaded && !isAdmin) {
        return (
            <div className="anim-pop mx-auto mt-16 max-w-md rounded-2xl border border-line bg-white p-8 text-center">
                <ShieldOff size={36} className="mx-auto text-slate-400" />
                <p className="mt-4 text-sm text-slate-600">{t("notAllowed")}</p>
            </div>
        );
    }

    const stats = overview?.stats;

    return (
        <div className="space-y-6">
            <div className="anim-rise">
                <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                <p className="mt-2 text-sm text-slate-500">{t("subtitle")}</p>
            </div>

            {failed && (
                <p role="alert" className="anim-pop flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertTriangle size={17} />
                    {tErrors.has(failed) ? tErrors(failed) : tErrors("serverError")}
                </p>
            )}

            {notice && (
                <p role="status" className="anim-pop flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <CheckCircle2 size={17} className="anim-check" />
                    {notice}
                </p>
            )}

            {/* Numbers */}
            {!stats ? (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    {Array.from({ length: 8 }, (_, index) => (
                        <div key={index} className="h-28 animate-pulse rounded-2xl border border-line bg-white" />
                    ))}
                </div>
            ) : (
                <div className="anim-stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <Stat icon={<Users size={20} />} label={t("teachers")} value={stats.teachers} locale={locale} />
                    <Stat icon={<UserPlus size={20} />} label={t("newThisMonth")} value={stats.newThisMonth} locale={locale} />
                    <Stat icon={<CheckCircle2 size={20} />} label={t("paid")} value={stats.paid} locale={locale} tone="green" />
                    <Stat icon={<Clock size={20} />} label={t("trial")} value={stats.trial} locale={locale} tone="blue" />
                    <Stat icon={<AlertTriangle size={20} />} label={t("expired")} value={stats.expired} locale={locale} tone="red" />
                    <Stat icon={<Wallet size={20} />} label={t("revenueThisMonth")} value={stats.revenueThisMonth} locale={locale} suffix={t("toman", { amount: "" })} />
                    <Stat icon={<TrendingUp size={20} />} label={t("revenueTotal")} value={stats.revenueTotal} locale={locale} suffix={t("toman", { amount: "" })} wide />
                </div>
            )}

            {overview && <RevenueChart payments={overview.payments} locale={locale} title={t("revenueChart")} toman={toman} />}

            {/* Lists */}
            {overview && (
                <section className="anim-rise rounded-2xl border border-line bg-white" style={{ animationDelay: "150ms" }}>
                    <div className="flex flex-wrap gap-1 border-b border-line p-2">
                        {(["teachers", "payments", "grants"] as const).map((item) => (
                            <button
                                key={item}
                                type="button"
                                onClick={() => setTab(item)}
                                className={`relative rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                                    tab === item ? "bg-navy text-white" : "text-slate-500 hover:bg-slate-50"
                                }`}
                            >
                                {t(item === "teachers" ? "tabTeachers" : item === "payments" ? "tabPayments" : "tabGrants")}
                                <span className={`ms-2 text-xs ${tab === item ? "text-white/60" : "text-slate-400"}`}>
                                    {numberFormat.format(
                                        item === "teachers"
                                            ? overview.teachers.length
                                            : item === "payments"
                                              ? overview.payments.length
                                              : overview.grants.length
                                    )}
                                </span>
                            </button>
                        ))}
                    </div>

                    {tab === "teachers" && (
                        <div key="teachers" className="anim-fade">
                            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                                <label className="relative flex-1">
                                    <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                        placeholder={t("search")}
                                        className="form-select !ps-10"
                                    />
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {(["all", "paid", "trial", "expired", "blocked"] as const).map((status) => (
                                        <button
                                            key={status}
                                            type="button"
                                            onClick={() => setStatusFilter(status)}
                                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                                statusFilter === status
                                                    ? "bg-navy text-white"
                                                    : "border border-line text-slate-600 hover:bg-slate-50"
                                            }`}
                                        >
                                            {status === "all" ? t("all") : t(`status_${status}`)}
                                            {status === "blocked" && overview.stats.blocked > 0 && (
                                                <span className="ms-1.5 opacity-60">{numberFormat.format(overview.stats.blocked)}</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <Table
                                empty={teachers.length === 0 ? t("empty") : null}
                                head={[t("teacher"), t("signedUp"), t("status"), t("until"), t("usage"), t("totalPaid"), t("actions")]}
                            >
                                {teachers.map((teacher) => (
                                    <tr key={teacher.id} className="transition hover:bg-haze">
                                        <td className="px-4 py-3">
                                            <Link
                                                href={`/admin/teachers/${teacher.id}`}
                                                className="font-semibold text-navy underline-offset-4 hover:text-mint-dark hover:underline"
                                            >
                                                {teacher.name}
                                            </Link>
                                            {teacher.blockedAt && (
                                                <span className="ms-2 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-[#FFFFFF]">
                                                    <Ban size={11} />
                                                    {t("status_blocked")}
                                                </span>
                                            )}
                                            <p dir="ltr" className="text-start text-xs text-slate-500">
                                                {teacher.phone}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">{formatDate(teacher.createdAt)}</td>
                                        <td className="px-4 py-3">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[teacher.status]}`}>
                                                {t(`status_${teacher.status}`)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">{formatDate(teacher.subscriptionUntil)}</td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {numberFormat.format(teacher.students)} / {numberFormat.format(teacher.classes)}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-navy">
                                            {teacher.totalPaid > 0 ? toman(teacher.totalPaid) : "—"}
                                        </td>
                                        <td className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setNotice(null);
                                                    setGiftFor(teacher);
                                                }}
                                                className="group flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-navy transition hover:border-navy"
                                            >
                                                <Gift size={14} className="transition-transform group-hover:-rotate-12 group-hover:scale-125" />
                                                {t("gift")}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </Table>
                        </div>
                    )}

                    {tab === "payments" && (
                        <div key="payments" className="anim-fade">
                            <Table
                                empty={overview.payments.length === 0 ? t("empty") : null}
                                head={[t("date"), t("teacher"), t("plan"), t("amount"), t("status"), t("refId")]}
                            >
                                {overview.payments.map((payment) => (
                                    <tr key={payment.id} className="transition hover:bg-haze">
                                        <td className="px-4 py-3 text-slate-600">{formatDate(payment.paidAt ?? payment.createdAt)}</td>
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-navy">{payment.teacherName}</p>
                                            <p dir="ltr" className="text-start text-xs text-slate-500">
                                                {payment.teacherPhone}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {t("planName", { months: numberFormat.format(PLAN_MONTHS[payment.plan] ?? 0) })}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-navy">{toman(payment.price)}</td>
                                        <td className="px-4 py-3">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${PAYMENT_STYLES[payment.status]}`}>
                                                {t(`payment_${payment.status}`)}
                                            </span>
                                        </td>
                                        <td dir="ltr" className="px-4 py-3 text-start text-xs text-slate-500">
                                            {payment.refId ?? "—"}
                                        </td>
                                    </tr>
                                ))}
                            </Table>
                        </div>
                    )}

                    {tab === "grants" && (
                        <div key="grants" className="anim-fade">
                            <Table
                                empty={overview.grants.length === 0 ? t("empty") : null}
                                head={[t("date"), t("teacher"), t("giftedDays"), t("note")]}
                            >
                                {overview.grants.map((grant) => (
                                    <tr key={grant.id} className="transition hover:bg-haze">
                                        <td className="px-4 py-3 text-slate-600">{formatDate(grant.createdAt)}</td>
                                        <td className="px-4 py-3 font-semibold text-navy">{grant.teacherName}</td>
                                        <td className="px-4 py-3 text-emerald-700">
                                            +{t("days", { days: numberFormat.format(grant.days) })}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">{grant.note || "—"}</td>
                                    </tr>
                                ))}
                            </Table>
                        </div>
                    )}
                </section>
            )}

            {giftFor && (
                <GiftDialog
                    teacher={giftFor}
                    onClose={() => setGiftFor(null)}
                    onDone={(next, days) => {
                        setOverview(next);
                        setNotice(t("giftDone", { days: numberFormat.format(days), name: giftFor.name }));
                        setGiftFor(null);
                    }}
                />
            )}
        </div>
    );
}

function Stat({
    icon,
    label,
    value,
    locale,
    suffix,
    tone,
    wide,
}: {
    icon: React.ReactNode;
    label: string;
    value: number;
    locale: string;
    suffix?: string;
    tone?: "green" | "blue" | "red";
    wide?: boolean;
}) {
    const toneClass =
        tone === "green"
            ? "bg-emerald-50 text-emerald-700"
            : tone === "blue"
              ? "bg-blue-50 text-blue-700"
              : tone === "red"
                ? "bg-red-50 text-red-700"
                : "bg-soft text-navy";

    return (
        <div className={`lift group rounded-2xl border border-line bg-white p-4 ${wide ? "col-span-2 lg:col-span-1" : ""}`}>
            <div
                className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${toneClass}`}
            >
                {icon}
            </div>
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-navy">
                <AnimatedNumber value={value} locale={locale} />
                {suffix && <span className="ms-1 text-xs font-medium text-slate-500">{suffix.trim()}</span>}
            </p>
        </div>
    );
}

/** Revenue per month (Persian months in Persian) for the last six months, as bars that grow in. */
function RevenueChart({
    payments,
    locale,
    title,
    toman,
}: {
    payments: AdminOverview["payments"];
    locale: string;
    title: string;
    toman: (amount: number) => string;
}) {
    const months = useMemo(() => {
        const calendar = locale === "fa" ? "persian" : "gregory";
        // Year-month key in the chosen calendar, e.g. "1405-9"
        const keyFormat = new Intl.DateTimeFormat(`en-US-u-ca-${calendar}`, { year: "numeric", month: "numeric" });
        const labelFormat = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", { month: "short" });
        const keyOf = (date: Date) => keyFormat.format(date);

        const list: { key: string; label: string; total: number }[] = [];
        // Walk back a day at a time and keep each new month, newest first
        for (let back = 0; list.length < 6 && back < 200; back++) {
            const date = new Date();
            date.setDate(date.getDate() - back);
            const key = keyOf(date);
            if (!list.some((month) => month.key === key)) list.push({ key, label: labelFormat.format(date), total: 0 });
        }

        for (const payment of payments) {
            if (payment.status !== "paid") continue;
            const month = list.find((item) => item.key === keyOf(new Date(payment.paidAt ?? payment.createdAt)));
            if (month) month.total += payment.price;
        }
        return list.reverse();
    }, [payments, locale]);

    const max = Math.max(1, ...months.map((month) => month.total));

    return (
        <section className="anim-rise rounded-2xl border border-line bg-white p-5" style={{ animationDelay: "100ms" }}>
            <h2 className="mb-5 flex items-center gap-2 text-sm font-bold text-navy">
                <CreditCard size={17} />
                {title}
            </h2>
            <div className="flex h-44 items-end gap-3">
                {months.map((month, index) => (
                    <div key={month.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                        <span className="text-[10px] text-slate-500 opacity-0 transition group-hover:opacity-100">
                            {toman(month.total)}
                        </span>
                        <div
                            className="bar-grow w-full max-w-14 rounded-t-lg bg-gradient-to-t from-navy to-[#2C5A94] transition group-hover:from-mint-dark group-hover:to-mint"
                            style={{
                                height: `${Math.max(3, (month.total / max) * 100)}%`,
                                animationDelay: `${index * 70}ms`,
                            }}
                        />
                        <span className="text-xs text-slate-500">{month.label}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function Table({ head, empty, children }: { head: string[]; empty: string | null; children: React.ReactNode }) {
    if (empty) return <p className="p-10 text-center text-sm text-slate-500">{empty}</p>;

    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-mist text-xs text-slate-500">
                    <tr>
                        {head.map((cell, index) => (
                            <th key={index} className="px-4 py-3 text-start font-medium">
                                {cell}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="anim-stagger divide-y divide-line">{children}</tbody>
            </table>
        </div>
    );
}

/** Must match MAX_GRANT_DAYS in backend/src/validation.ts */
const MAX_GIFT_DAYS = 36_500;

export function GiftDialog({
    teacher,
    onClose,
    onDone,
}: {
    teacher: Pick<Teacher, "id" | "name" | "subscriptionUntil">;
    onClose: () => void;
    onDone: (overview: AdminOverview, days: number) => void;
}) {
    const t = useTranslations("Admin");
    const tErrors = useTranslations("Errors");
    const locale = useLocale();
    const numberFormat = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US");
    const [daysText, setDaysText] = useState("30");
    const days = Number(daysText);
    const isValid = days >= 1 && days <= MAX_GIFT_DAYS;
    // The same sum as the server: after the current end, or from now if it is over
    const [openedAt] = useState(() => Date.now());
    const endsAt = new Date(
        Math.max(teacher.subscriptionUntil ? Date.parse(teacher.subscriptionUntil) : 0, openedAt) + days * 86_400_000
    );
    const [note, setNote] = useState("");
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsBusy(true);
        setError(null);
        try {
            onDone(await grantDays(teacher.id, days, note.trim()), days);
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
            setIsBusy(false);
        }
    }

    return (
        <div
            className="anim-fade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
            onClick={onClose}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-label={t("giftTitle", { name: teacher.name })}
                onSubmit={submit}
                onClick={(event) => event.stopPropagation()}
                className="anim-pop my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-2 flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                        <Gift size={19} className="text-mint" />
                        {t("giftTitle", { name: teacher.name })}
                    </h2>
                    <button type="button" onClick={onClose} aria-label={t("cancel")} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                        <X size={18} />
                    </button>
                </div>
                <p className="mb-5 text-xs leading-6 text-slate-500">{t("giftHint")}</p>

                <label htmlFor="gift-days" className="mb-2 block text-sm font-medium text-navy">
                    {t("giftDays")}
                </label>
                <div className="mb-3 flex flex-wrap gap-2">
                    {[7, 30, 90, 180, 365].map((value) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setDaysText(String(value))}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                days === value ? "bg-navy text-white" : "border border-line text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            {t("days", { days: numberFormat.format(value) })}
                        </button>
                    ))}
                </div>
                <input
                    id="gift-days"
                    inputMode="numeric"
                    autoComplete="off"
                    dir="ltr"
                    value={localDigits(daysText, locale)}
                    onChange={(event) => setDaysText(toLatinDigits(event.target.value).replace(/\D/g, "").slice(0, 5))}
                    aria-describedby="gift-until"
                    className="form-select"
                />
                <p id="gift-until" aria-live="polite" className="mb-4 mt-2 min-h-5 text-xs text-slate-500">
                    {isValid
                        ? t("giftUntil", {
                              date: new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                              }).format(endsAt),
                          })
                        : daysText && tErrors("daysRange")}
                </p>

                <label htmlFor="gift-note" className="mb-2 block text-sm font-medium text-navy">
                    {t("giftNote")}
                </label>
                <input
                    id="gift-note"
                    value={note}
                    maxLength={200}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder={t("giftNotePlaceholder")}
                    className="form-select"
                />

                {error && (
                    <p role="alert" className="anim-pop mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                        <AlertTriangle size={16} />
                        {error}
                    </p>
                )}

                <div className="mt-6 flex gap-3">
                    <button
                        type="submit"
                        disabled={isBusy || !isValid}
                        className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-2 disabled:opacity-40"
                    >
                        {t("giftSubmit")}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        {t("cancel")}
                    </button>
                </div>
            </form>
        </div>
    );
}
