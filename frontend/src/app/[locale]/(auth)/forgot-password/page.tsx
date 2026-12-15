import ForgotPasswordForm from "@/components/ForgotPasswordForm";
import { titleOf } from "@/lib/metadata";

export const generateMetadata = titleOf("forgotPassword");

export default function ForgotPasswordPage() {
    return <ForgotPasswordForm />;
}
