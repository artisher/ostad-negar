import AuthForm from "@/components/AuthForm";
import { publicMetaOf } from "@/lib/metadata";

export const generateMetadata = publicMetaOf("register", "/register");

export default function RegisterPage() {
    return <AuthForm mode="register" />;
}
