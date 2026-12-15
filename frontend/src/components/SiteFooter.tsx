import { getLocale, getTranslations } from "next-intl/server";
import { GraduationCap, Mail, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { SITE, localDigits } from "@/lib/site";

/**
 * The Enamad trust seal, exactly as enamad.ir gave it (it must not be changed,
 * or the seal stops showing). Shown on every public page, including the home page.
 */
const ENAMAD_SEAL = `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=9280179&Code=0U0c22AAH6pBduiuzAdcEQVfpVE8rxGC'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=9280179&Code=0U0c22AAH6pBduiuzAdcEQVfpVE8rxGC' alt='' style='cursor:pointer' code='0U0c22AAH6pBduiuzAdcEQVfpVE8rxGC'></a>`;

/** Bottom of the public pages, with the legal pages and contact details. */
export default async function SiteFooter() {
    const t = await getTranslations("Site");
    const tCommon = await getTranslations("Common");
    const locale = await getLocale();

    const links = [
        { href: "/terms", label: t("terms") },
        { href: "/privacy", label: t("privacy") },
        { href: "/contact", label: t("contact") },
    ];

    return (
        <footer className="bg-navy text-white">
            <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-3 lg:px-8">
                <div>
                    <div className="flex items-center gap-2 text-lg font-bold">
                        <GraduationCap size={22} />
                        {tCommon("brand")}
                    </div>
                    <p className="mt-3 max-w-xs text-sm leading-7 text-slate-300">{t("tagline")}</p>
                    <div
                        className="mt-5 inline-flex min-h-24 min-w-20 items-center justify-center rounded-xl bg-white p-2 [&_img]:h-auto [&_img]:max-w-[110px]"
                        dangerouslySetInnerHTML={{ __html: ENAMAD_SEAL }}
                    />
                </div>

                <nav aria-label={t("linksTitle")}>
                    <h2 className="text-sm font-bold">{t("linksTitle")}</h2>
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        {links.map((link) => (
                            <li key={link.href}>
                                <Link href={link.href} className="transition hover:text-white hover:underline underline-offset-4">
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                <div>
                    <h2 className="text-sm font-bold">{t("contactTitle")}</h2>
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        <li>
                            <a href={`tel:${SITE.phone}`} className="inline-flex items-center gap-2 transition hover:text-white">
                                <Phone size={15} />
                                <span dir="ltr">{localDigits(SITE.phoneDisplay, locale)}</span>
                            </a>
                        </li>
                        <li>
                            <a href={`mailto:${SITE.email}`} className="inline-flex items-center gap-2 break-all transition hover:text-white">
                                <Mail size={15} className="shrink-0" />
                                <span dir="ltr">{SITE.email}</span>
                            </a>
                        </li>
                    </ul>
                </div>
            </div>

            <div className="border-t border-white/10">
                <p className="mx-auto max-w-7xl px-5 py-5 text-center text-xs text-slate-400 lg:px-8">
                    {t("rights", {
                        // The solar year (۱۴۰۵) on Persian pages
                        year: new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-US", {
                            year: "numeric",
                        }).format(new Date()),
                    })}
                </p>
            </div>
        </footer>
    );
}
