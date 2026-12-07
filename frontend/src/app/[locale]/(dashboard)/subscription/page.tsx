import { Suspense } from "react";
import SubscriptionPageContent from "@/components/SubscriptionPageContent";

export default function SubscriptionPage() {
    // Suspense: the page reads ?payment= from the address
    return (
        <Suspense>
            <SubscriptionPageContent />
        </Suspense>
    );
}
