import NotesPageContent from "@/components/NotesPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("notes");

export default function NotesPage() {
    return <NotesPageContent />;
}
