import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/dal";
import { QuickLog } from "./quick-log";

export const metadata = { title: "快速记录 · Fitness" };

export default async function LogPage() {
  await requireProfile();
  return (
    <AppShell title="快速记录" active="/log">
      <p className="text-sm text-stone-500">
        吃了什么、练了什么、睡得怎样、心情、体重、月经情况，一句话说完，AI 帮你分类记好。
      </p>
      <QuickLog />
      <div className="pt-2">
        <p className="mb-2 text-sm text-stone-500">也可以单独记录</p>
        <Link href="/diet/add" className="block rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <span className="font-medium">记一餐</span>
          <span className="block text-sm text-stone-500">拍照、文字或手动填写</span>
        </Link>
      </div>
    </AppShell>
  );
}
