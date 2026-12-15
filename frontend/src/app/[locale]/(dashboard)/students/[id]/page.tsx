import StudentProfile from "@/components/StudentProfile";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("student");

export default async function StudentProfilePage({
    params,
}: {
    params: Promise<{ locale: string; id: string }>;
}) {
    const { id } = await params;

    return <StudentProfile studentId={id} />;
}