import StudentsPageContent from "@/components/StudentsPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("students");

export default function StudentsPage() {
    return <StudentsPageContent />;
}