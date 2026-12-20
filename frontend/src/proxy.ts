import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

/** Must match SESSION_COOKIE in backend/src/auth.ts */
const SESSION_COOKIE = "ostadyar_session";

/** Pages that need a login. */
const PROTECTED = ["/dashboard", "/calendar", "/students", "/classes", "/notes", "/subscription", "/settings", "/admin"];

export default function proxy(request: NextRequest) {
    const match = request.nextUrl.pathname.match(/^\/(en|fa)(\/.*)?$/);

    if (match) {
        const [, locale, rest = "/"] = match;
        const needsLogin = PROTECTED.some((path) => rest === path || rest.startsWith(`${path}/`));

        // A quick check for the cookie only; the API checks that the login is
        // really valid and the app comes back here if it isn't.
        if (needsLogin && !request.cookies.has(SESSION_COOKIE)) {
            const url = new URL(`/${locale}/login`, request.url);
            url.searchParams.set("next", rest + request.nextUrl.search);
            return NextResponse.redirect(url);
        }

        // Already logged in: don't ask for the password again. If the login
        // turns out to be over, the app removes the cookie and comes back here.
        if ((rest === "/login" || rest === "/register") && request.cookies.has(SESSION_COOKIE)) {
            const next = request.nextUrl.searchParams.get("next");
            return NextResponse.redirect(
                new URL(`/${locale}${next && /^\/[^/\\]/.test(next) ? next : "/dashboard"}`, request.url)
            );
        }
    }

    return intlMiddleware(request);
}

export const config = {
    matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
