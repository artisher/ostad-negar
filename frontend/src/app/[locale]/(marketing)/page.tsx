import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Reveal from "@/components/Reveal";
import PricingSection from "@/components/PricingSection";
import { SITE_URL, alternatesOf } from "@/lib/metadata";
import { SITE, localDigits } from "@/lib/site";
import {
    CalendarDays,
    Users,
    BookOpen,
    ArrowUpLeft,
    CheckCircle2,
    ClipboardCheck,
    Smartphone,
    ShieldCheck,
    Plus,
    Sparkles,
} from "lucide-react";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return { alternates: alternatesOf(locale, "") };
}

const FAQ_KEYS = ["what", "free", "safe", "mobile", "expired", "groups", "refund"] as const;

export default async function LandingPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    setRequestLocale(locale);

    const t = await getTranslations("Landing");
    const digits = (text: string) => localDigits(text, locale);

    const features = [
        { icon: CalendarDays, title: t("calendarTitle"), description: t("calendarDescription") },
        { icon: Users, title: t("studentsTitle"), description: t("studentsDescription") },
        { icon: BookOpen, title: t("lessonsTitle"), description: t("lessonsDescription") },
        { icon: ClipboardCheck, title: t("homeworkTitle"), description: t("homeworkDescription") },
        { icon: Smartphone, title: t("mobileTitle"), description: t("mobileDescription") },
        { icon: ShieldCheck, title: t("safeTitle"), description: t("safeDescription") },
    ];

    // Sample lessons for the preview card
    const previewLessons = [
        { time: "13:00 - 14:30", name: t("previewLessons.firstName"), detail: t("previewLessons.first") },
        { time: "15:00 - 16:30", name: t("previewLessons.groupName"), detail: t("previewLessons.second") },
        { time: "17:00 - 18:30", name: t("previewLessons.thirdName"), detail: t("previewLessons.third") },
    ];

    const steps = [1, 2, 3].map((step) => ({
        number: digits(String(step)),
        title: t(`step${step}Title` as "step1Title"),
        text: t(`step${step}Text` as "step1Text"),
    }));

    const linkClass = "font-semibold text-mint-dark hover:underline";
    const answerLinks = {
        privacy: (chunks: React.ReactNode) => (
            <Link href="/privacy" className={linkClass}>
                {chunks}
            </Link>
        ),
        terms: (chunks: React.ReactNode) => (
            <Link href="/terms" className={linkClass}>
                {chunks}
            </Link>
        ),
        contact: (chunks: React.ReactNode) => (
            <Link href="/contact" className={linkClass}>
                {chunks}
            </Link>
        ),
    };
    const plainLinks = { privacy: (chunks: string) => chunks, terms: (chunks: string) => chunks, contact: (chunks: string) => chunks };

    // Tells search engines the name of this site, and the other ways people write it
    const names = ["استادنگار", "استاد نگار", "OstadNegar", "Ostad Negar"];
    const siteName = locale === "fa" ? "استادنگار" : "OstadNegar";
    const brand = {
        name: siteName,
        alternateName: [...names.filter((name) => name !== siteName), SITE.domain],
        url: `${SITE_URL}/`,
    };
    const brandData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": `${SITE_URL}/#website`,
                ...brand,
                inLanguage: ["fa", "en"],
                publisher: { "@id": `${SITE_URL}/#organization` },
            },
            {
                "@type": "Organization",
                "@id": `${SITE_URL}/#organization`,
                ...brand,
                logo: `${SITE_URL}/icons/icon-512.png`,
            },
        ],
    };

    // Lets search engines show the questions and answers directly in results
    const faqData = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: FAQ_KEYS.map((key) => ({
            "@type": "Question",
            name: t(`faq.${key}.q`),
            acceptedAnswer: { "@type": "Answer", text: t.markup(`faq.${key}.a`, plainLinks) },
        })),
    };

    return (
        <main className="min-h-screen bg-mist text-navy">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(brandData).replace(/</g, "\\u003c") }}
            />
            <SiteHeader onHome />

            {/* Hero */}
            <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2 lg:px-8 lg:py-32">
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
                    <div className="anim-blob absolute -top-10 start-[10%] h-72 w-72 rounded-full bg-mint/30 blur-3xl" />
                    <div
                        className="anim-blob absolute bottom-0 end-[5%] h-80 w-80 rounded-full bg-blue-300/35 blur-3xl"
                        style={{ animationDelay: "-6s" }}
                    />
                </div>
                <div className="anim-stagger relative space-y-7">
                    <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800">
                        <CheckCircle2 size={15} />
                        {t("badge")}
                    </div>

                    <h1 className="max-w-xl text-4xl font-extrabold leading-[1.5] tracking-tight md:text-5xl">
                        {t("title")}
                    </h1>

                    <p className="max-w-lg text-base leading-8 text-slate-500 md:text-lg">
                        {t("description")}
                    </p>

                    <div className="flex flex-wrap items-center gap-4">
                        <Link
                            href="/register"
                            className="group flex items-center gap-3 rounded-xl bg-navy px-7 py-4 text-sm font-bold text-white shadow-lg shadow-blue-950/10 transition hover:-translate-y-1 hover:bg-navy-2"
                        >
                            {t("cta")}
                            {/* Points "forward": up-left in Persian, up-right in English */}
                            <ArrowUpLeft size={18} className="anim-nudge-hover ltr:-scale-x-100" />
                        </Link>

                        <a
                            href="#features"
                            className="rounded-xl border border-slate-200 bg-white px-7 py-4 text-sm font-semibold transition hover:bg-slate-50"
                        >
                            {t("secondaryCta")}
                        </a>
                    </div>

                    <p className="text-xs text-slate-400">{t("tagline")}</p>
                </div>

                {/* Dashboard Preview */}
                <div className="anim-pop relative" style={{ animationDelay: "250ms" }}>
                <div className="anim-float rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl shadow-navy/10">
                    <div className="mb-6 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-bold">{t("previewTitle")}</p>
                            <p className="mt-1 text-xs text-slate-400">{t("previewCount")}</p>
                        </div>
                        <CalendarDays className="text-blue-600" />
                    </div>

                    <div className="anim-stagger">
                    {previewLessons.map((lesson) => (
                        <div
                            key={lesson.time}
                            className="mb-3 flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4"
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
                                    <Users size={19} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold">{lesson.name}</p>
                                    <p className="mt-1 text-xs text-slate-400">{lesson.detail}</p>
                                </div>
                            </div>

                            <span dir="ltr" className="text-xs font-semibold text-navy">
                                {digits(lesson.time)}
                            </span>
                        </div>
                    ))}
                    </div>

                    <div className="mt-5 rounded-2xl bg-navy p-5 text-white">
                        <p className="text-xs text-blue-200">{t("homeworkReminder")}</p>
                        <p className="mt-2 text-sm font-semibold">{t("homeworkText")}</p>
                    </div>
                </div>
                </div>
            </section>

            {/* The real app: computer and phone */}
            <section className="relative overflow-hidden border-t border-slate-200 bg-white pb-28 pt-24">
                <div className="mx-auto max-w-6xl px-5 lg:px-8">
                    <Reveal className="mb-14 text-center">
                        <h2 className="text-3xl font-bold">{t("showcaseTitle")}</h2>
                        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-500">{t("showcaseSubtitle")}</p>
                    </Reveal>

                    <Reveal className="relative">
                        <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-navy/15 md:block md:w-[86%]">
                            <div dir="ltr" className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-3">
                                <span className="h-3 w-3 rounded-full bg-red-300" />
                                <span className="h-3 w-3 rounded-full bg-amber-300" />
                                <span className="h-3 w-3 rounded-full bg-emerald-300" />
                                <span className="mx-auto rounded-md bg-white px-10 py-1 text-xs text-slate-400">ostadnegar.ir</span>
                            </div>
                            <Image
                                src={`/screens/${locale}-desktop.webp`}
                                width={1440}
                                height={900}
                                alt={t("showcaseDesktopAlt")}
                                unoptimized
                                className="block h-auto w-full"
                            />
                        </div>

                        <div className="mx-auto w-[250px] md:absolute md:-bottom-14 md:end-0 md:w-[230px] lg:w-[250px]">
                            <div className="anim-float overflow-hidden rounded-[2.4rem] border-[8px] border-navy bg-navy shadow-2xl shadow-navy/30">
                                <Image
                                    src={`/screens/${locale}-mobile.webp`}
                                    width={600}
                                    height={1298}
                                    alt={t("showcaseMobileAlt")}
                                    unoptimized
                                    className="block h-auto w-full rounded-[1.8rem]"
                                />
                            </div>
                        </div>
                    </Reveal>
                </div>
            </section>

            {/* Features */}
            <section id="features" className="border-t border-slate-200 bg-mist py-24">
                <div className="mx-auto max-w-7xl px-5 lg:px-8">
                    <Reveal className="mb-14 text-center">
                        <h2 className="text-3xl font-bold">{t("featuresTitle")}</h2>
                        <p className="mt-4 text-sm text-slate-500">{t("featuresSubtitle")}</p>
                    </Reveal>

                    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {features.map((feature, index) => {
                            const Icon = feature.icon;

                            return (
                                <Reveal key={feature.title} delay={(index % 3) * 0.12} className="h-full">
                                <div className="lift group h-full rounded-2xl border border-slate-200 bg-white p-7">
                                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-white transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                                        <Icon size={23} />
                                    </div>
                                    <h3 className="text-lg font-bold">{feature.title}</h3>
                                    <p className="mt-3 text-sm leading-7 text-slate-500">
                                        {feature.description}
                                    </p>
                                </div>
                                </Reveal>
                            );
                        })}
                    </div>

                    <Reveal className="mt-10 flex flex-wrap justify-center gap-2">
                        {t("extras")
                            .split("|")
                            .map((extra) => (
                                <span
                                    key={extra}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    <Sparkles size={13} className="text-mint-dark" />
                                    {extra}
                                </span>
                            ))}
                    </Reveal>
                </div>
            </section>

            {/* How it works */}
            <section className="border-t border-slate-200 bg-white py-24">
                <div className="mx-auto max-w-6xl px-5 lg:px-8">
                    <Reveal className="mb-14 text-center">
                        <h2 className="text-3xl font-bold">{t("stepsTitle")}</h2>
                        <p className="mt-4 text-sm text-slate-500">{t("stepsSubtitle")}</p>
                    </Reveal>

                    <ol className="grid gap-6 md:grid-cols-3">
                        {steps.map((step, index) => (
                            <Reveal key={step.number} delay={index * 0.12} className="h-full">
                                <li className="relative h-full rounded-2xl border border-slate-200 bg-mist p-7">
                                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint text-xl font-extrabold text-on-mint shadow-lg shadow-mint/30">
                                        {step.number}
                                    </span>
                                    <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                                    <p className="mt-3 text-sm leading-7 text-slate-500">{step.text}</p>
                                </li>
                            </Reveal>
                        ))}
                    </ol>
                </div>
            </section>

            <PricingSection />

            {/* FAQ */}
            <section id="faq" className="border-t border-slate-200 bg-white py-24">
                <div className="mx-auto max-w-3xl px-5 lg:px-8">
                    <Reveal className="mb-12 text-center">
                        <h2 className="text-3xl font-bold">{t("faqTitle")}</h2>
                    </Reveal>

                    <Reveal className="space-y-3">
                        {FAQ_KEYS.map((key) => (
                            <details
                                key={key}
                                className="group rounded-2xl border border-slate-200 bg-mist transition open:bg-white open:shadow-sm"
                            >
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-start font-bold [&::-webkit-details-marker]:hidden">
                                    {t(`faq.${key}.q`)}
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-navy transition-transform duration-300 group-open:rotate-45 group-open:bg-navy group-open:text-white">
                                        <Plus size={17} />
                                    </span>
                                </summary>
                                <p className="px-6 pb-6 text-sm leading-8 text-slate-600">
                                    {t.rich(`faq.${key}.a`, answerLinks)}
                                </p>
                            </details>
                        ))}
                    </Reveal>
                </div>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(faqData).replace(/</g, "\\u003c") }}
                />
            </section>

            {/* Last call */}
            <section className="px-5 pb-24 pt-4 lg:px-8">
                <Reveal className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-navy px-6 py-14 text-center text-white md:px-12">
                    <div aria-hidden className="anim-blob absolute -top-20 start-[-5%] h-64 w-64 rounded-full bg-mint/25 blur-3xl" />
                    <div
                        aria-hidden
                        className="anim-blob absolute -bottom-24 end-[-5%] h-72 w-72 rounded-full bg-blue-400/25 blur-3xl"
                        style={{ animationDelay: "-5s" }}
                    />
                    <div className="relative">
                        <h2 className="text-2xl font-extrabold md:text-3xl">{t("ctaTitle")}</h2>
                        <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-blue-100">{t("ctaText")}</p>
                        <div className="mt-8 flex flex-wrap justify-center gap-3">
                            <Link
                                href="/register"
                                className="group flex items-center gap-3 rounded-xl bg-mint px-7 py-4 text-sm font-bold text-navy shadow-lg shadow-mint/20 transition hover:-translate-y-1 hover:bg-mint-2"
                            >
                                {t("ctaButton")}
                                <ArrowUpLeft size={18} className="anim-nudge-hover ltr:-scale-x-100" />
                            </Link>
                            <Link
                                href="/login"
                                className="rounded-xl border border-white/20 px-7 py-4 text-sm font-semibold text-white transition hover:bg-white/10"
                            >
                                {t("ctaLogin")}
                            </Link>
                        </div>
                    </div>
                </Reveal>
            </section>

            <SiteFooter />
        </main>
    );
}
