import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
    // The form reads ?next= from the address, which needs a Suspense boundary
    return (
        <Suspense>
            <AuthForm mode="register" />
        </Suspense>
    );
}
