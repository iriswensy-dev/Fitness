import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-1 text-2xl font-semibold">Fitness</h1>
      <p className="mb-8 text-stone-500">记录饮食、训练和作息，看清自己的变化</p>
      {children}
    </main>
  );
}
