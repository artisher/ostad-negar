import AuthForm from "@/components/AuthForm";
import { publicMetaOf } from "@/lib/metadata";

export const generateMetadata = publicMetaOf("login", "/login");

export default function LoginPage() {
    return <AuthForm mode="login" />;
}
