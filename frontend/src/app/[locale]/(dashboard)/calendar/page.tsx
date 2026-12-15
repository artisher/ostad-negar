import CalendarPageContent from "@/components/CalendarPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("calendar");

export default function CalendarPage() {
    return <CalendarPageContent />;
}