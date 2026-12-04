import Link from "next/link";
import type { ReactNode } from "react";

const tabs = [
  { href: "/", label: "今日" },
  { href: "/diet", label: "饮食" },
  { href: "/log", label: "+", primary: true },
  { href: "/training", label: "训练" },
  { href: "/me", label: "我的" },
] as const;

export function AppShell({
  title,
  active,
  children,
}: {
  title: string;
  active: (typeof tabs)[number]["href"];
  children: ReactNode;
}) {
  return (
    <div className="mx-auto min-h-screen max-w-md pb-24">
      <header className="px-4 pb-2 pt-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
      </header>
      <main className="space-y-4 px-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {tabs.map((t) => (
            <li key={t.href} className="flex justify-center">
              <Link
                href={t.href}
                className={
                  "primary" in t
                    ? "my-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-teal-700 text-2xl text-white"
                    : `py-3 text-sm ${active === t.href ? "font-semibold text-teal-700" : "text-stone-500"}`
                }
                aria-label={"primary" in t ? "快速记录" : undefined}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function ComingSoon({ what }: { what: string }) {
  return (
    <p className="rounded-2xl bg-white p-6 text-center text-stone-500 ring-1 ring-stone-200">
      {what}正在开发中，下一个版本上线。
    </p>
  );
}
