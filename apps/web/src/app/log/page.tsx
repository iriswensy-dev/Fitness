import { AppShell, ComingSoon } from "@/components/app-shell";
import { requireProfile } from "@/lib/dal";

export default async function Page() {
  await requireProfile();
  return (
    <AppShell title="快速记录" active="/log">
      <ComingSoon what="快速记录" />
    </AppShell>
  );
}
