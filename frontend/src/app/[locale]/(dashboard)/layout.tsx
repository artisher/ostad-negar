import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import AppNotices from "@/components/AppNotices";
import MobileNav from "@/components/MobileNav";
import ThemeSync from "@/components/ThemeSync";
import InstallPrompt from "@/components/InstallPrompt";
import SubscriptionBanner from "@/components/SubscriptionBanner";
import DataGate from "@/components/DataGate";
import ConfirmHost from "@/components/ConfirmDialog";

// Private pages: search engines should not list them
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Pages in this group need a login; src/proxy.ts sends visitors without one to /login.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="app-shell flex min-h-screen bg-canvas text-navy">
            <div className="sticky top-0 hidden h-dvh lg:block">
                <Sidebar />
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
                <Header />
                <SubscriptionBanner />
                <main className="flex-1 bg-canvas p-4 pb-28 sm:p-5 sm:pb-28 md:p-8 md:pb-28 lg:pb-8">
                    <DataGate>{children}</DataGate>
                </main>
            </div>

            <ThemeSync />
            <InstallPrompt />
            <MobileNav />
            <AppNotices />
            <ConfirmHost />
        </div>
    );
}
