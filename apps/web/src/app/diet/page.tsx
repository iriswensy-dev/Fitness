import { AppShell, ComingSoon } from "@/components/app-shell";
import { requireProfile } from "@/lib/dal";

export default async function Page() {
  await requireProfile();
  return (
    <AppShell title="饮食记录" active="/diet">
      <ComingSoon what="饮食记录" />
    </AppShell>
  );
}
