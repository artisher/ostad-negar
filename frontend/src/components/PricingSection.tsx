"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { loadPlans, type Plan } from "@/lib/storage";
import Reveal from "./Reveal";

/** The plans and prices on the home page, read from the server so they always match checkout. */
export default function PricingSection() {
    const t = useTranslations("Landing");
    const locale = useLocale();
    const [data, setData] = useState<{ plans: Plan[]; trialDays: number } | null>(null);

    useEffect(() => {
        loadPlans()
            .then(setData)
            .catch(() => setData(null));
    }, []);

    const numberFormat = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US");
    const price = (toman: number) => t("price", { amount: numberFormat.format(toman) });
    const features = t("planFeatures").split("|");

    const plans = data?.plans ?? [];
    const monthlyPrice = plans.find((plan) => plan.months === 1)?.price ?? 0;
    const longest = Math.max(0, ...plans.map((plan) => plan.months));
    const trialDays = numberFormat.format(data?.trialDays ?? 7);

    return (
        <section id="pricing" className="border-t border-slate-200 bg-mist py-24">
            <div className="mx-auto max-w-6xl px-5 lg:px-8">
                <Reveal className="mb-14 text-center">
                    <h2 className="text-3xl font-bold">{t("pricingTitle")}</h2>
                    <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-500">
                        {t("pricingSubtitle", { days: trialDays })}
                    </p>
                </Reveal>

                <div className="grid items-stretch gap-6 pt-3 md:grid-cols-3">
                    {data === null
                        ? [0, 1, 2].map((item) => (
                              <div key={item} className="h-[26rem] animate-pulse rounded-3xl border border-slate-200 bg-white" />
                          ))
                        : plans.map((plan, index) => {
                              const isBest = plan.months === longest;
                              const fullPrice = monthlyPrice * plan.months;
                              const savingPercent =
                                  fullPrice > plan.price ? Math.round(((fullPrice - plan.price) / fullPrice) * 100) : 0;

                              return (
                                  <Reveal key={plan.id} delay={index * 0.12} className="h-full">
                                      <div
                                          className={`lift relative flex h-full flex-col rounded-3xl border p-7 ${
                                              isBest
                                                  ? "border-navy bg-navy text-white shadow-2xl shadow-navy/25"
                                                  : "border-slate-200 bg-white"
                                          }`}
                                      >
                                          {isBest && (
                                              <span className="anim-shine absolute -top-3 start-7 flex items-center gap-1 rounded-full bg-mint px-3 py-1 text-xs font-bold text-on-mint">
                                                  <Sparkles size={13} />
                                                  {t("bestValue")}
                                              </span>
                                          )}

                                          <div className="flex items-center justify-between gap-2">
                                              <h3 className="text-lg font-bold">
                                                  {t("planName", { months: numberFormat.format(plan.months) })}
                                              </h3>
                                              {savingPercent > 0 && (
                                                  <span
                                                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                                          isBest ? "bg-white/15 text-[#7CF2C8]" : "bg-emerald-50 text-emerald-700"
                                                      }`}
                                                  >
                                                      {t("saving", { percent: numberFormat.format(savingPercent) })}
                                                  </span>
                                              )}
                                          </div>

                                          <p className="mt-6 text-3xl font-extrabold">{price(plan.price)}</p>
                                          <p className={`mt-2 h-5 text-xs ${isBest ? "text-blue-200" : "text-slate-500"}`}>
                                              {plan.months > 1 &&
                                                  t("perMonth", { amount: price(Math.round(plan.price / plan.months)) })}
                                          </p>

                                          <ul className="mt-7 flex-1 space-y-3 text-sm">
                                              {features.map((feature) => (
                                                  <li key={feature} className="flex items-center gap-2">
                                                      <span
                                                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                                              isBest ? "bg-mint text-on-mint" : "bg-emerald-50 text-emerald-700"
                                                          }`}
                                                      >
                                                          <Check size={13} strokeWidth={3} />
                                                      </span>
                                                      {feature}
                                                  </li>
                                              ))}
                                          </ul>

                                          <Link
                                              href="/register"
                                              className={`mt-8 rounded-xl px-5 py-3.5 text-center text-sm font-bold transition hover:-translate-y-0.5 ${
                                                  isBest
                                                      ? "bg-white text-navy hover:bg-blue-50"
                                                      : "bg-navy text-white hover:bg-navy-2"
                                              }`}
                                          >
                                              {t("startTrial", { days: trialDays })}
                                          </Link>
                                      </div>
                                  </Reveal>
                              );
                          })}
                </div>

                <p className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <ShieldCheck size={15} className="text-emerald-600" />
                    {t("paymentNote")}
                </p>
            </div>
        </section>
    );
}
