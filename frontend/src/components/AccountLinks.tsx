"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getLoginStatus } from "@/lib/storage";

/** "Log in" and "Sign up", or one button into the app for someone already signed in. */
export default function AccountLinks() {
    const t = useTranslations("Common");
    const [loggedIn, setLoggedIn] = useState(false);

    useEffect(() => {
        let ignore = false;
        getLoginStatus()
            .then((value) => {
                if (!ignore) setLoggedIn(value);
            })
            .catch(() => {});
        return () => {
            ignore = true;
        };
    }, []);

    const main = "whitespace-nowrap rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-2 sm:px-5";

    if (loggedIn) {
        return (
            <Link href="/dashboard" className={main}>
                {t("openApp")}
            </Link>
        );
    }

    return (
        <>
            <Link href="/login" className="whitespace-nowrap rounded-xl px-2 py-2.5 text-sm font-semibold hover:bg-slate-100 sm:px-4">
                {t("login")}
            </Link>
            {/* Both don't fit on phones; the page itself has a big sign-up button */}
            <Link href="/register" className={`hidden min-[430px]:block ${main}`}>
                {t("register")}
            </Link>
        </>
    );
}
