import { getTranslations } from "next-intl/server";
import { FileText, Mail, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import Reveal from "./Reveal";
import type { LegalDocument } from "@/content/legal";
import { SITE, localDigits } from "@/lib/site";

/** Shared look of the terms and privacy pages. */
export default async function LegalPage({
    document,
    locale,
    kind,
}: {
    document: LegalDocument;
    locale: string;
    kind: "terms" | "privacy";
}) {
    const t = await getTranslations("Site");

    const fill = (text: string) =>
        text.replaceAll("{email}", SITE.email).replaceAll("{phone}", localDigits(SITE.phoneDisplay, locale));

    const updated = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(new Date(`${SITE.legalUpdated}T12:00:00`));

    const Icon = kind === "terms" ? FileText : ShieldCheck;

    return (
        <main className="min-h-screen bg-mist text-navy">
            <SiteHeader />

            <div className="mx-auto max-w-3xl px-5 py-14 lg:py-20">
                <div className="anim-rise">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-white">
                        <Icon size={24} />
                    </span>
                    <h1 className="mt-5 text-3xl font-extrabold md:text-4xl">{document.title}</h1>
                    <p className="mt-3 text-sm text-slate-500">{t("updated", { date: updated })}</p>
                    <p className="mt-6 text-base leading-8 text-slate-600">{document.intro}</p>
                </div>

                {/* Contents */}
                <nav
                    aria-label={t("contents")}
                    className="anim-rise mt-8 rounded-2xl border border-slate-200 bg-white p-5"
                    style={{ animationDelay: "80ms" }}
                >
                    <h2 className="text-sm font-bold">{t("contents")}</h2>
                    <ol className="mt-3 grid gap-x-6 gap-y-2 text-sm text-slate-600 sm:grid-cols-2">
                        {document.sections.map((section, index) => (
                            <li key={section.title}>
                                <a href={`#section-${index + 1}`} className="hover:text-mint-dark hover:underline underline-offset-4">
                                    {localDigits(String(index + 1), locale)}. {section.title}
                                </a>
                            </li>
                        ))}
                    </ol>
                </nav>

                <div className="mt-10 space-y-5">
                    {document.sections.map((section, index) => (
                        <Reveal key={section.title}>
                            <section
                                id={`section-${index + 1}`}
                                className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 md:p-7"
                            >
                                <h2 className="flex items-center gap-3 text-lg font-bold">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-soft text-sm">
                                        {localDigits(String(index + 1), locale)}
                                    </span>
                                    {section.title}
                                </h2>
                                <div className="mt-4 space-y-3 text-[15px] leading-8 text-slate-600">
                                    {section.body.map((block, blockIndex) =>
                                        Array.isArray(block) ? (
                                            <ul key={blockIndex} className="space-y-2">
                                                {block.map((item) => (
                                                    <li key={item} className="flex gap-3">
                                                        <span className="mt-3.5 h-1.5 w-1.5 shrink-0 rounded-full bg-mint" />
                                                        <span>{fill(item)}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p key={blockIndex}>{fill(block)}</p>
                                        )
                                    )}
                                </div>
                            </section>
                        </Reveal>
                    ))}
                </div>

                <Reveal>
                    <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-navy p-6 text-white sm:flex-row sm:items-center">
                        <p className="text-sm leading-7">{t("questions")}</p>
                        <Link
                            href="/contact"
                            className="flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-navy transition hover:-translate-y-0.5"
                        >
                            <Mail size={16} />
                            {t("contact")}
                        </Link>
                    </div>
                </Reveal>
            </div>

            <SiteFooter />
        </main>
    );
}
