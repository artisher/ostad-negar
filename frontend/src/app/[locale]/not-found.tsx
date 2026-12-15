import { useLocale, useTranslations } from "next-intl";
import { Compass } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { localDigits } from "@/lib/site";

export default function NotFound() {
    const t = useTranslations("NotFound");
    const locale = useLocale();

    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-mist px-5 text-center text-navy">
            <span className="anim-float mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-navy text-white shadow-lg">
                <Compass size={38} />
            </span>
            <p className="text-6xl font-extrabold">{localDigits("404", locale)}</p>
            <p className="mt-4 max-w-sm text-base leading-8 text-slate-600">{t("text")}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link href="/" className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-2">
                    {t("home")}
                </Link>
                <Link
                    href="/dashboard"
                    className="rounded-xl border border-line bg-white px-6 py-3 text-sm font-semibold text-navy hover:bg-soft"
                >
                    {t("dashboard")}
                </Link>
            </div>
        </main>
    );
}
