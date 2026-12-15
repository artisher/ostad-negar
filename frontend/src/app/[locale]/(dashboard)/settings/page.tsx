import SettingsPageContent from "@/components/SettingsPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("settings");

export default function SettingsPage() {
    return <SettingsPageContent />;
}
