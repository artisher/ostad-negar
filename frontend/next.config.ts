import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Where the API server (../backend) runs. The browser only ever talks to this
// site; /api/* is passed on to the backend, so login cookies stay on one site.
const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
    // Builds a self-contained server in .next/standalone, so the server needs no npm install
    output: "standalone",
    // No "X-Powered-By: Next.js" header
    poweredByHeader: false,
    async rewrites() {
        return [
            {
                source: "/api/:path*",
                destination: `${backendUrl}/api/:path*`,
            },
        ];
    },
};

export default withNextIntl(nextConfig);
