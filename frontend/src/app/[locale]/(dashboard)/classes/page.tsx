import ClassesPageContent from "@/components/ClassesPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("classes");

export default function ClassesPage() {
  return <ClassesPageContent />;
}