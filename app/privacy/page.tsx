import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/app/components/SiteHeader";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Privacy · Buildweeks" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-ink mb-1">{title}</h2>
      <div className="text-sm text-ink-soft leading-relaxed flex flex-col gap-2">{children}</div>
    </section>
  );
}

// A plain-language note about the app's data, not a legal policy
export default async function PrivacyPage() {
  const user = await getCurrentUser();
  return (
    <>
      <SiteHeader user={user ?? undefined} />
      <div className="p-4 md:p-6 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight mb-2">Privacy</h1>
        <p className="text-sm text-ink-soft leading-relaxed mb-6">
          Buildweeks is a small personal project. Here&apos;s what it keeps about you.
        </p>

        <div className="flex flex-col gap-6">
          <Section title="What's stored">
            <ul className="list-disc pl-5 flex flex-col gap-1">
              <li>From your Google account: your name, email address and profile picture link.</li>
              <li>The plans you create, with their activities and any notes you write on them.</li>
              <li>A sign-in session, for security. It ends when you sign out.</li>
              <li>The apps you&apos;ve connected, such as Claude, and the access tokens they use.</li>
            </ul>
          </Section>

          <Section title="Where">
            <p>Buildweeks is hosted using Neon and Vercel, and uses Google for sign-in.</p>
          </Section>

          <Section title="Ads and sharing">
            <p>
              At the moment, Buildweeks doesn&apos;t serve ads or use tracking cookies. Your data
              isn&apos;t sold, and it&apos;s only shared with apps you choose to connect.
            </p>
            <p>
              Vercel Web Analytics counts page visits to show how the app is used. It doesn&apos;t use
              cookies or identify you, and it isn&apos;t linked to your account.
            </p>
          </Section>

          <Section title="Who can see your plans">
            <p>
              Only you can see your plans in the app, along with any apps you&apos;ve connected. Soon you&apos;ll
              be able to share a plan with your coach or others.
            </p>
          </Section>

          <Section title="Connected apps">
            <p>
              You can connect an app such as Claude to Buildweeks. Once you sign in and allow it, the app can
              read and change your plans on your behalf. It can&apos;t see anyone else&apos;s plans. Only apps
              Buildweeks knows can ask: Claude, ChatGPT, VS Code, Cursor and apps on your own computer.
            </p>
            <p>
              Plan data the app reads is handled under that app&apos;s own privacy policy, for example
              Anthropic&apos;s for Claude.
            </p>
            <p>
              To revoke access, go to{" "}
              <Link href="/account" className="link">
                Account
              </Link>{" "}
              → <strong>Connected apps</strong> and select <strong>Disconnect</strong>. It takes effect
              straight away.
            </p>
          </Section>

          <Section title="Deleting your data">
            <p>
              <Link href="/account" className="link">
                Account
              </Link>{" "}
              → <strong>Delete my account</strong> removes your account, your plans, your sessions and your
              connected apps straight away. Database backups may keep a copy for a short time.
            </p>
          </Section>
        </div>
      </div>
    </>
  );
}
