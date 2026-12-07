import DashboardPlanner from "@/components/DashboardPlanner";

export default function DashboardPage() {
    // "Today" is worked out in the browser (see useToday), because this page is
    // built ahead of time and the server date would be the build date.
    return <DashboardPlanner />;
}
