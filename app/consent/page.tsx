import type { Metadata } from "next";
import { headers } from "next/headers";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { oauthConsentAction } from "@/app/actions";
import Button from "@/app/components/Button";
import Link from "next/link";
import { Check } from "lucide-react";
import SiteHeader, { LogoMark } from "@/app/components/SiteHeader";
import { auth } from "@/lib/auth";
import { clientDomain, redirectPlace } from "@/lib/oauth-redirects";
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
  const redirectUri = query?.get("redirect_uri") ?? "";
  const domain = clientId ? clientDomain(clientId) : null;
  const client = clientId
    ? await auth.api.getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() })
    : null;

  return (
    <>
      <SiteHeader user={user} />
      <div className="p-6 max-w-md mx-auto w-full">
        {query && client ? (
          <>
            <div className="flex items-center gap-2 mb-4 text-ink">
              <LogoMark size={32} />
              <span className="text-lg font-bold tracking-tight">Buildweeks</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight mb-2">Allow access to your plans?</h1>
            <p className="text-sm text-ink-soft leading-relaxed mb-3">
              <strong className="break-words">{client.client_name ?? "An app"}</strong> wants to:
            </p>
            <ul data-consent-access className="text-sm text-ink-soft leading-relaxed mb-3 flex flex-col gap-1.5">
              {[
                "See your plans: their weeks, activities and notes",
                "Add, change, move and delete activities, saved straight away",
                "Know your name and email",
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-muted" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted leading-relaxed mb-3">
              It can&apos;t create or delete plans or change their settings. You can disconnect it any time from{" "}
              <Link href="/account" className="link">
                Account
              </Link>
              .
            </p>
            <p data-consent-from className="text-sm text-muted leading-relaxed mb-3">
              {domain ? `Details from ${domain}.` : "The app chose this name itself."} Allowing sends you back to{" "}
              <strong className="text-ink-soft break-words">{redirectPlace(redirectUri)}</strong>.
            </p>
            <p className="text-sm text-muted leading-relaxed mb-6">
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
            <p className="text-sm text-ink-soft leading-relaxed">
              Start connecting again from the app you were using.
            </p>
          </>
        )}
      </div>
    </>
  );
}
