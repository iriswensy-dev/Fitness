import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/dal";

const entries = [
  { href: "/diet/add", label: "记一餐", desc: "拍照、文字或手动填写", ready: true },
  { href: "#", label: "一句话记录", desc: "说一句话，AI 自动分类录入（开发中）", ready: false },
  { href: "#", label: "记训练", desc: "力量、有氧、球类（开发中）", ready: false },
  { href: "#", label: "作息与状态打卡", desc: "睡眠、精力、心情（开发中）", ready: false },
];

export default async function LogPage() {
  await requireProfile();
  return (
    <AppShell title="快速记录" active="/log">
      <ul className="space-y-3">
        {entries.map((e) => (
          <li key={e.label}>
            {e.ready ? (
              <Link href={e.href} className="block rounded-2xl bg-white p-4 ring-1 ring-stone-200">
                <span className="font-medium">{e.label}</span>
                <span className="block text-sm text-stone-500">{e.desc}</span>
              </Link>
            ) : (
              <div className="rounded-2xl bg-white p-4 opacity-50 ring-1 ring-stone-200">
                <span className="font-medium">{e.label}</span>
                <span className="block text-sm text-stone-500">{e.desc}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
