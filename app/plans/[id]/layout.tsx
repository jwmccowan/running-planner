import { notFound } from "next/navigation";
import PlanShell from "@/app/components/plan/PlanShell";
import { getDb } from "@/lib/db";
import { loadPlanWithRole } from "@/lib/plan-store";
import { requireUser } from "@/lib/session";

// The plan's three tabs (Today, Plan, Insights) share one shell, so switching tabs keeps the plan's edits and undo
export default async function PlanLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const loaded = await loadPlanWithRole(getDb(), id, user.id);
  if (!loaded) notFound();
  return (
    <PlanShell plan={loaded.plan} role={loaded.role} user={user}>
      {children}
    </PlanShell>
  );
}
