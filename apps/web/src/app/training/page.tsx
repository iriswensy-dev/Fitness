import { AppShell, ComingSoon } from "@/components/app-shell";
import { requireProfile } from "@/lib/dal";

export default async function Page() {
  await requireProfile();
  return (
    <AppShell title="训练记录" active="/training">
      <ComingSoon what="训练记录" />
    </AppShell>
  );
}
