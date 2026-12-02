import type { Metadata } from "next";
import { headers } from "next/headers";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { oauthConsentAction } from "@/app/actions";
import Button from "@/app/components/Button";
import SiteHeader from "@/app/components/SiteHeader";
import { auth } from "@/lib/auth";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Allow access · Buildweeks" };

// The authorize request Better Auth redirected here with: only the parameters it signed
async function verifiedOAuthQuery(searchParams: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    for (const v of [value ?? []].flat()) params.append(key, v);
  }
  const signed = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
  const query = new URLSearchParams([...params].filter(([key]) => signed.has(key)));
  const { secret } = await auth.$context;
  return (await verifyOAuthQueryParams(query.toString(), secret)) ? query : null;
}

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const query = await verifiedOAuthQuery(await searchParams);
  const clientId = query?.get("client_id");
  const client = clientId
    ? await auth.api.getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() })
    : null;

  return (
    <>
      <SiteHeader email={user.email} />
      <div className="p-6 max-w-md mx-auto w-full">
        {query && client ? (
          <>
            <h1 className="text-2xl font-bold tracking-tight mb-2">Allow access to your plans?</h1>
            <p className="text-sm text-zinc-700 leading-relaxed mb-2">
              <strong className="break-words">{client.client_name ?? "An app"}</strong> wants to see and edit
              your Buildweeks plans, and to know your name and email.
            </p>
            <p className="text-sm text-zinc-500 leading-relaxed mb-6">
              Signed in as {user.email}. Only allow apps you started connecting yourself.
            </p>
            <form className="flex items-center gap-3">
              <Button variant="primary" formAction={oauthConsentAction.bind(null, query.toString(), true)}>
                Allow
              </Button>
              <Button variant="quiet" formAction={oauthConsentAction.bind(null, query.toString(), false)}>
                Cancel
              </Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight mb-2">This link has expired</h1>
            <p className="text-sm text-zinc-700 leading-relaxed">
              Start connecting again from the app you were using.
            </p>
          </>
        )}
      </div>
    </>
  );
}
