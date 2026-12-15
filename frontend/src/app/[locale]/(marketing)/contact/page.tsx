import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CreditCard, KeyRound, Mail, MessageCircleQuestion, Phone, Smartphone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Reveal from "@/components/Reveal";
import { SITE, localDigits } from "@/lib/site";
import { alternatesOf } from "@/lib/metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Contact" });
    return { title: t("title"), description: t("subtitle"), alternates: alternatesOf(locale, "/contact") };
}

export default async function ContactPage({ params }: Props) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Contact");

    const ways = [
        {
            icon: Phone,
            title: t("phoneTitle"),
            hint: t("phoneHint"),
            value: localDigits(SITE.phoneDisplay, locale),
            href: `tel:${SITE.phone}`,
            action: t("call"),
        },
        {
            icon: Mail,
            title: t("emailTitle"),
            hint: t("emailHint"),
            value: SITE.email,
            href: `mailto:${SITE.email}`,
            action: t("sendEmail"),
        },
    ];

    const tips = [
        { icon: Smartphone, text: t("tipPhone") },
        { icon: CreditCard, text: t("tipPayment") },
        { icon: KeyRound, text: t("tipPassword") },
    ];

    return (
        <main className="min-h-screen bg-mist text-navy">
            <SiteHeader />

            <div className="mx-auto max-w-4xl px-5 py-14 lg:py-20">
                <div className="anim-rise text-center">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-white">
                        <MessageCircleQuestion size={24} />
                    </span>
                    <h1 className="mt-5 text-3xl font-extrabold md:text-4xl">{t("title")}</h1>
                    <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-slate-500">{t("subtitle")}</p>
                </div>

                <div className="anim-stagger mt-12 grid gap-5 md:grid-cols-2">
                    {ways.map((way) => {
                        const Icon = way.icon;
                        return (
                            <a
                                key={way.title}
                                href={way.href}
                                className="lift group flex flex-col rounded-2xl border border-slate-200 bg-white p-7"
                            >
                                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-white transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                                    <Icon size={22} />
                                </span>
                                <h2 className="mt-5 text-lg font-bold">{way.title}</h2>
                                <p className="mt-1 text-sm text-slate-500">{way.hint}</p>
                                <p dir="ltr" className="mt-4 break-all text-start text-lg font-semibold text-mint-dark">
                                    {way.value}
                                </p>
                                <span className="mt-5 inline-flex w-fit items-center rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold transition group-hover:border-navy">
                                    {way.action}
                                </span>
                            </a>
                        );
                    })}
                </div>

                <Reveal>
                    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-7">
                        <h2 className="text-lg font-bold">{t("tipsTitle")}</h2>
                        <ul className="mt-5 space-y-4">
                            {tips.map((tip) => {
                                const Icon = tip.icon;
                                return (
                                    <li key={tip.text} className="flex items-start gap-3 text-sm leading-7 text-slate-600">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-soft text-navy">
                                            <Icon size={16} />
                                        </span>
                                        {tip.text}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                </Reveal>

                <Reveal>
                    <p className="mt-8 text-center text-sm text-slate-500">
                        {t.rich("legal", {
                            terms: (chunks) => (
                                <Link href="/terms" className="font-semibold text-mint-dark hover:underline">
                                    {chunks}
                                </Link>
                            ),
                            privacy: (chunks) => (
                                <Link href="/privacy" className="font-semibold text-mint-dark hover:underline">
                                    {chunks}
                                </Link>
                            ),
                        })}
                    </p>
                </Reveal>
            </div>

            <SiteFooter />
        </main>
    );
}
