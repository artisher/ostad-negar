"use client";

import { useEffect } from "react";
import { reportError } from "@/components/ErrorScreen";
import "./globals.css";

// Last resort, when even the main layout broke (so no translations are loaded): both languages.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        reportError(error);
    }, [error]);

    return (
        <html lang="fa" dir="rtl">
            <body className="flex min-h-screen items-center justify-center bg-mist px-5 text-center text-navy">
                <div className="w-full max-w-md rounded-3xl border border-line bg-white px-6 py-10 shadow-sm">
                    <h1 className="text-xl font-extrabold">مشکلی پیش آمد</h1>
                    <p className="mt-2 text-sm leading-7 text-slate-500">
                        صفحه درست باز نشد. دوباره امتحان کن؛ اطلاعاتت سر جایش است.
                    </p>
                    <p className="mt-4 text-sm leading-7 text-slate-500" dir="ltr">
                        Something went wrong. Please try again; your data is safe.
                    </p>
                    <button
                        type="button"
                        onClick={reset}
                        className="mt-6 rounded-xl bg-navy px-6 py-3 text-sm font-bold text-white"
                    >
                        تلاش دوباره · Try again
                    </button>
                </div>
            </body>
        </html>
    );
}
