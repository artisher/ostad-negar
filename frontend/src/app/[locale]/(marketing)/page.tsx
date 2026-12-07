import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Reveal from "@/components/Reveal";
import PricingSection from "@/components/PricingSection";
import {
    CalendarDays,
    Users,
    BookOpen,
    ArrowUpLeft,
    CheckCircle2,
} from "lucide-react";

export default async function LandingPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    setRequestLocale(locale);

    const t = await getTranslations("Landing");

    const features = [
        { icon: CalendarDays, title: t("calendarTitle"), description: t("calendarDescription") },
        { icon: Users, title: t("studentsTitle"), description: t("studentsDescription") },
        { icon: BookOpen, title: t("lessonsTitle"), description: t("lessonsDescription") },
    ];

    // Sample lessons for the preview card (the names stay as written)
    const previewLessons = [
        { time: "13:00 - 14:30", name: "Alex Johnson", detail: t("previewLessons.first") },
        { time: "15:00 - 16:30", name: t("previewLessons.groupName"), detail: t("previewLessons.second") },
        { time: "17:00 - 18:30", name: "Sarah Miller", detail: t("previewLessons.third") },
    ];

    return (
        <main className="min-h-screen bg-mist text-navy">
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
                                {lesson.time}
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

            {/* Features */}
            <section id="features" className="border-t border-slate-200 bg-white py-24">
                <div className="mx-auto max-w-7xl px-5 lg:px-8">
                    <Reveal className="mb-14 text-center">
                        <h2 className="text-3xl font-bold">{t("featuresTitle")}</h2>
                        <p className="mt-4 text-sm text-slate-500">{t("featuresSubtitle")}</p>
                    </Reveal>

                    <div className="grid gap-6 md:grid-cols-3">
                        {features.map((feature, index) => {
                            const Icon = feature.icon;

                            return (
                                <Reveal key={feature.title} delay={index * 0.12} className="h-full">
                                <div className="lift group h-full rounded-2xl border border-slate-200 p-7">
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
                </div>
            </section>

            <PricingSection />

            <SiteFooter />
        </main>
    );
}
