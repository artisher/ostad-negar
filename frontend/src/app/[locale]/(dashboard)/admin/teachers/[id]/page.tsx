import AdminTeacherContent from "@/components/AdminTeacherContent";

export default async function AdminTeacherPage({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}) {
    const { id } = await params;

    return <AdminTeacherContent teacherId={id} />;
}
