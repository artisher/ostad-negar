import ForgotPasswordForm from "@/components/ForgotPasswordForm";
import { publicMetaOf } from "@/lib/metadata";

export const generateMetadata = publicMetaOf("forgotPassword", "/forgot-password");

export default function ForgotPasswordPage() {
    return <ForgotPasswordForm />;
}
