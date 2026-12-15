import AdminTeacherContent from "@/components/AdminTeacherContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("adminTeacher");

export default async function AdminTeacherPage({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}) {
    const { id } = await params;

    return <AdminTeacherContent teacherId={id} />;
}
