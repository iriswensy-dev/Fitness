import { AuthForm } from "../auth-form";

export const metadata = { title: "登录 · Fitness" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
