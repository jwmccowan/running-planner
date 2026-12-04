import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { disconnectAppAction } from "@/app/actions";
import Button from "@/app/components/Button";
import ConnectedAppTimes from "@/app/components/ConnectedAppTimes";
import { listConnectedApps } from "@/lib/connected-apps";
import { getDb } from "@/lib/db";
import { countOwnedPlans } from "@/lib/plan-store";
import { requireUser } from "@/lib/session";
import DeleteAccountForm from "@/app/components/DeleteAccountForm";
import SignOutButton from "@/app/components/SignOutButton";
import SiteHeader from "@/app/components/SiteHeader";

export const metadata: Metadata = { title: "Account · Buildweeks" };

export default async function AccountPage() {
  await connection();
  const user = await requireUser();
  const ownedPlanCount = await countOwnedPlans(getDb(), user.id);
  const connectedApps = await listConnectedApps(getDb(), user.id);
  const renderedAt = new Date();

  return (
    <>
      <SiteHeader user={user} />
      <div className="p-4 md:p-6 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight mb-4">Account</h1>

        <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 mb-4">
          <dt className="text-muted">Name</dt>
          <dd className="text-ink break-words">{user.name}</dd>
          <dt className="text-muted">Email</dt>
          <dd className="text-ink break-all">{user.email}</dd>
          <dt className="text-muted">Signed in with</dt>
          <dd className="text-ink">Google</dd>
        </dl>

        <div className="flex items-center gap-4 text-sm mb-8">
          <SignOutButton />
          <Link href="/privacy" className="link">
            Privacy
          </Link>
        </div>

        <section className="mb-8" aria-labelledby="connected-apps">
          <h2 id="connected-apps" className="text-base font-semibold text-ink mb-1">
            Connected apps
          </h2>
          {connectedApps.length === 0 ? (
            <p className="text-sm text-muted">
              No apps can use your plans. Apps like Claude ask for access when you connect them.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted mb-2">These apps can see and edit your plans.</p>
              <ul className="text-sm divide-y divide-line border-y border-line">
                {connectedApps.map((app) => (
                  <li key={app.clientId} className="flex items-center justify-between gap-4 py-2">
                    <div className="min-w-0">
                      <div className="text-ink break-words">{app.name ?? "Unnamed app"}</div>
                      <ConnectedAppTimes
                        connectedAt={app.connectedAt}
                        lastUsedAt={app.lastUsedAt}
                        renderedAt={renderedAt}
                      />
                    </div>
                    <form>
                      <Button
                        variant="quiet"
                        aria-label={`Disconnect ${app.name ?? "unnamed app"}`}
                        formAction={disconnectAppAction.bind(null, app.clientId)}
                      >
                        Disconnect
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <DeleteAccountForm ownedPlanCount={ownedPlanCount} />
      </div>
    </>
  );
}
