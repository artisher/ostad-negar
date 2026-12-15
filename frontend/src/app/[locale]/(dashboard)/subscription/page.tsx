import { Suspense } from "react";
import SubscriptionPageContent from "@/components/SubscriptionPageContent";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("subscription");

export default function SubscriptionPage() {
    // Suspense: the page reads ?payment= from the address
    return (
        <Suspense>
            <SubscriptionPageContent />
        </Suspense>
    );
}
