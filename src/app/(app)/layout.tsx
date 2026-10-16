import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  return <AppShell user={user}>{children}</AppShell>;
}
