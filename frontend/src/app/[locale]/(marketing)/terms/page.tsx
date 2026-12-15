import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import LegalPage from "@/components/LegalPage";
import { TERMS } from "@/content/legal";
import { alternatesOf } from "@/lib/metadata";

type Props = { params: Promise<{ locale: string }> };

const documentFor = (locale: string) => TERMS[locale === "en" ? "en" : "fa"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    const document = documentFor(locale);
    return { title: document.title, description: document.description, alternates: alternatesOf(locale, "/terms") };
}

export default async function TermsPage({ params }: Props) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <LegalPage document={documentFor(locale)} locale={locale} kind="terms" />;
}
