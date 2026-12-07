import StudentProfile from "@/components/StudentProfile";

export default async function StudentProfilePage({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}) {
    const { id } = await params;

    return <StudentProfile studentId={id} />;
}