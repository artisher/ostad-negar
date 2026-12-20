import { getTranslations } from "next-intl/server";
import { GraduationCap } from "lucide-react";
import { Link } from "@/i18n/navigation";
import AccountLinks from "./AccountLinks";
import LanguageSwitcher from "./LanguageSwitcher";

/**
 * Top bar of the public pages (home, terms, privacy, contact).
 * On the home page the section links just scroll; elsewhere they go home first.
 */
export default async function SiteHeader({ onHome = false }: { onHome?: boolean }) {
    const tCommon = await getTranslations("Common");

    const sectionLink = (id: string, label: string) => {
        const className = "hidden text-sm text-slate-600 hover:text-navy md:block";
        return onHome ? (
            <a href={`#${id}`} className={className}>
                {label}
            </a>
        ) : (
            <Link href={`/#${id}`} className={className}>
                {label}
            </Link>
        );
    };

    return (
        <header className="anim-drop border-b border-slate-200 bg-white">
            <nav className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-5 lg:px-8">
                <Link href="/" className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-white">
                        <GraduationCap size={25} />
                    </div>
                    <span className="text-xl font-bold">{tCommon("brand")}</span>
                </Link>

                <div className="flex items-center gap-2 sm:gap-4">
                    {sectionLink("features", tCommon("features"))}
                    {sectionLink("pricing", tCommon("pricing"))}
                    {sectionLink("faq", tCommon("faq"))}

                    <LanguageSwitcher className="text-slate-600 hover:bg-slate-100" />

                    <AccountLinks />
                </div>
            </nav>
        </header>
    );
}
