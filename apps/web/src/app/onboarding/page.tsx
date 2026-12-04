import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { getProfile, requireUser } from "@/lib/dal";

export const metadata = { title: "填写档案 · Fitness" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getProfile(user.id)) redirect("/");
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-2xl font-semibold">先认识一下你</h1>
      <p className="mb-6 mt-1 text-stone-500">用来计算你的基础代谢和每日热量目标，之后可以随时修改。</p>
      <ProfileForm from="onboarding" />
    </main>
  );
}
