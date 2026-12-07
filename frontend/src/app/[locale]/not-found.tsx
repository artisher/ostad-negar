import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
    const isPersian = useLocale() === "fa";

    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-mist px-5 text-center text-navy">
            <p className="text-6xl font-extrabold">404</p>
            <p className="text-lg text-slate-600">
                {isPersian ? "این صفحه پیدا نشد." : "This page could not be found."}
            </p>
            <Link
                href="/dashboard"
                className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-2"
            >
                {isPersian ? "بازگشت به داشبورد" : "Back to dashboard"}
            </Link>
        </main>
    );
}
