import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import LegalPage from "@/components/LegalPage";
import { PRIVACY } from "@/content/legal";
import { alternatesOf } from "@/lib/metadata";

type Props = { params: Promise<{ locale: string }> };

const documentFor = (locale: string) => PRIVACY[locale === "en" ? "en" : "fa"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    const document = documentFor(locale);
    return { title: document.title, description: document.description, alternates: alternatesOf(locale, "/privacy") };
}

export default async function PrivacyPage({ params }: Props) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <LegalPage document={documentFor(locale)} locale={locale} kind="privacy" />;
}
