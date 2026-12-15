import DashboardPlanner from "@/components/DashboardPlanner";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("dashboard");

export default function DashboardPage() {
    // "Today" is worked out in the browser (see useToday), because this page is
    // built ahead of time and the server date would be the build date.
    return <DashboardPlanner />;
}
