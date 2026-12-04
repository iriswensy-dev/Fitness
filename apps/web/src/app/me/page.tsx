import { logout } from "@/app/actions/auth";
import { AppShell } from "@/components/app-shell";
import { ProfileForm } from "@/components/profile-form";
import { Card } from "@/components/ui";
import { getLatestWeightKg, requireProfile } from "@/lib/dal";

export const metadata = { title: "我的 · Fitness" };

export default async function MePage() {
  const { user, profile } = await requireProfile();
  const weightKg = await getLatestWeightKg(user.id);

  return (
    <AppShell title="我的" active="/me">
      <Card title="个人档案">
        <ProfileForm from="settings" defaults={{ ...profile, weightKg }} />
      </Card>
      <Card title="账号">
        <p className="mb-3 text-sm text-stone-600">{user.email}</p>
        <form action={logout}>
          <button type="submit" className="text-sm text-red-600 underline">
            退出登录
          </button>
        </form>
      </Card>
    </AppShell>
  );
}
