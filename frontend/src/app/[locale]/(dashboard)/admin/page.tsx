import AdminPageContent from "@/components/AdminPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("admin");

export default function AdminPage() {
    return <AdminPageContent />;
}
