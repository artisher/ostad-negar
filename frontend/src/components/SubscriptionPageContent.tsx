"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, CreditCard, Receipt, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { ApiError, loadBilling, startCheckout, type Billing, type PlanId } from "@/lib/storage";
import { useAppData } from "@/lib/useAppData";
import { daysUntil } from "./SubscriptionBanner";

const RESULTS = ["paid", "cancelled", "failed", "checking"] as const;
type PaymentResult = (typeof RESULTS)[number];

export default function SubscriptionPageContent() {
    const t = useTranslations("Subscription");
    const tErrors = useTranslations("Errors");
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { subscription } = useAppData();

    const [billing, setBilling] = useState<Billing | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Zarinpal sends the teacher back here with ?payment=paid|cancelled|failed|checking
    const [result] = useState(() => {
        const value = searchParams.get("payment");
        return RESULTS.find((item) => item === value) ?? null;
    });

    useEffect(() => {
        if (searchParams.has("payment")) router.replace(pathname);
        loadBilling()
            .then(setBilling)
            .catch(() => setLoadFailed(true));
        // Only once, when the page opens
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const numberFormat = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US");
    const dateFormat = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
    const price = (toman: number) => t("price", { amount: numberFormat.format(toman) });

    async function pay(plan: PlanId) {
        setError(null);
        setBusyPlan(plan);
        try {
            // Off to Zarinpal's payment page; it sends the teacher back here afterwards
            window.location.assign(await startCheckout(plan, locale));
        } catch (caught) {
            const code = caught instanceof ApiError ? caught.reason : "serverError";
            setError(tErrors.has(code) ? tErrors(code) : tErrors("serverError"));
            setBusyPlan(null);
        }
    }

    const current = billing?.subscription ?? subscription;
    const monthlyPrice = billing?.plans.find((plan) => plan.months === 1)?.price ?? 0;
    const days = current?.until ? daysUntil(current.until) : 0;

    return (
        <div className="max-w-5xl space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-navy">{t("title")}</h1>
                <p className="mt-2 text-sm text-slate-500">{t("subtitle")}</p>
            </div>

            {result && <ResultNotice result={result} />}

            {/* Current status */}
            {current && (
                <section
                    className={`anim-rise flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                        current.active ? "border-line bg-white" : "border-red-200 bg-red-50"
                    }`}
                >
                    <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            current.active ? "bg-emerald-50 text-emerald-700" : "bg-red-100 text-red-700"
                        }`}
                    >
                        {current.active ? <ShieldCheck size={22} /> : <AlertTriangle size={22} />}
                    </span>
                    <div className="min-w-0">
                        <p className="font-bold text-navy">
                            {!current.active ? t("expired") : current.trial ? t("trialActive") : t("active")}
                        </p>
                        <p className="mt-1 text-sm leading-7 text-slate-600">
                            {current.active && current.until
                                ? t("activeUntil", {
                                      date: dateFormat.format(new Date(current.until)),
                                      days: numberFormat.format(days),
                                  })
                                : t("expiredText")}
                        </p>
                    </div>
                </section>
            )}

            {error && (
                <p role="alert" className="anim-pop flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertTriangle size={17} />
                    {error}
                </p>
            )}

            {billing && !billing.available && (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{tErrors("paymentUnavailable")}</p>
            )}

            {/* Plans */}
            <section>
                <h2 className="mb-3 text-sm font-bold text-navy">{t("choosePlan")}</h2>
                {loadFailed ? (
                    <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{tErrors("serverError")}</p>
                ) : !billing ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        {[0, 1, 2].map((item) => (
                            <div key={item} className="h-72 animate-pulse rounded-2xl border border-line bg-white" />
                        ))}
                    </div>
                ) : (
                    <div className="anim-stagger grid grid-cols-1 gap-4 pt-3 md:grid-cols-3">
                        {billing.plans.map((plan) => {
                            const fullPrice = monthlyPrice * plan.months;
                            const saving = fullPrice - plan.price;
                            const isBest = plan.months === Math.max(...billing.plans.map((item) => item.months));

                            return (
                                <div
                                    key={plan.id}
                                    className={`lift relative flex flex-col rounded-2xl border bg-white p-6 ${
                                        isBest ? "border-navy shadow-lg shadow-navy/10" : "border-line"
                                    }`}
                                >
                                    {isBest && (
                                        <span className="anim-shine absolute -top-3 start-6 flex items-center gap-1 rounded-full bg-mint px-3 py-1 text-xs font-bold text-on-mint">
                                            <Sparkles size={13} />
                                            {t("bestValue")}
                                        </span>
                                    )}
                                    <h3 className="font-bold text-navy">
                                        {t("planName", { months: numberFormat.format(plan.months) })}
                                    </h3>
                                    <p className="mt-4 text-2xl font-bold text-navy">{price(plan.price)}</p>
                                    <p className="mt-1 h-5 text-xs text-slate-500">
                                        {plan.months > 1 &&
                                            t("perMonth", { amount: price(Math.round(plan.price / plan.months)) })}
                                    </p>
                                    <p className="mt-3 h-6 text-sm font-semibold text-emerald-700">
                                        {saving > 0 &&
                                            t("saving", {
                                                amount: price(saving),
                                                percent: numberFormat.format(Math.round((saving / fullPrice) * 100)),
                                            })}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => pay(plan.id)}
                                        disabled={busyPlan !== null || !billing.available}
                                        className={`mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-40 ${
                                            isBest
                                                ? "bg-navy text-white hover:bg-navy-2"
                                                : "border border-navy text-navy hover:bg-slate-50"
                                        }`}
                                    >
                                        <CreditCard size={17} />
                                        {busyPlan === plan.id ? t("redirecting") : t("pay")}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
                <p className="mt-3 flex items-start gap-2 text-xs leading-6 text-slate-500">
                    <Clock size={14} className="mt-1 shrink-0" />
                    {t("extendNote")}
                </p>
            </section>

            {/* Payment history */}
            {billing && billing.payments.length > 0 && (
                <section className="anim-rise rounded-2xl border border-line bg-white p-6">
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-navy">
                        <Receipt size={19} />
                        {t("history")}
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="w-full text-start text-sm">
                            <thead className="text-xs text-slate-500">
                                <tr>
                                    <th className="pb-2 text-start font-medium">{t("date")}</th>
                                    <th className="pb-2 text-start font-medium">{t("plan")}</th>
                                    <th className="pb-2 text-start font-medium">{t("amount")}</th>
                                    <th className="pb-2 text-start font-medium">{t("refId")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {billing.payments.map((payment) => {
                                    const plan = billing.plans.find((item) => item.id === payment.plan);
                                    return (
                                        <tr key={payment.id} className="border-t border-line text-navy">
                                            <td className="py-3">{dateFormat.format(new Date(payment.paidAt))}</td>
                                            <td className="py-3">
                                                {plan ? t("planName", { months: numberFormat.format(plan.months) }) : payment.plan}
                                            </td>
                                            <td className="py-3">{price(payment.price)}</td>
                                            <td className="py-3" dir="ltr">
                                                {payment.refId}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}

function ResultNotice({ result }: { result: PaymentResult }) {
    const t = useTranslations("Subscription");

    const styles = {
        paid: { className: "bg-emerald-50 text-emerald-800", icon: <CheckCircle2 size={18} className="anim-check" /> },
        cancelled: { className: "bg-amber-50 text-amber-900", icon: <XCircle size={18} /> },
        checking: { className: "bg-amber-50 text-amber-900", icon: <Clock size={18} /> },
        failed: { className: "bg-red-50 text-red-700", icon: <AlertTriangle size={18} /> },
    }[result];

    return (
        <p
            role={result === "paid" ? "status" : "alert"}
            className={`anim-pop flex items-start gap-2 rounded-xl px-4 py-3 text-sm leading-7 ${styles.className}`}
        >
            <span className="mt-1 shrink-0">{styles.icon}</span>
            {t(`result_${result}`)}
        </p>
    );
}
