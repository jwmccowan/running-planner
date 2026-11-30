import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/app/components/SiteHeader";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Privacy · Running Planner" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-zinc-900 mb-1">{title}</h2>
      <div className="text-sm text-zinc-700 leading-relaxed flex flex-col gap-2">{children}</div>
    </section>
  );
}

// A plain-language note about the app's data, not a legal policy
export default async function PrivacyPage() {
  const user = await getCurrentUser();
  return (
    <>
      <SiteHeader email={user?.email} />
      <div className="p-4 md:p-6 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-bold tracking-tight mb-2">Privacy</h1>
        <p className="text-sm text-zinc-700 leading-relaxed mb-6">
          Running Planner is a small personal project. Here&apos;s what it keeps about you.
        </p>

        <div className="flex flex-col gap-6">
          <Section title="What's stored">
            <ul className="list-disc pl-5 flex flex-col gap-1">
              <li>From your Google account: your name, email address and profile picture link.</li>
              <li>The plans you create, with their activities.</li>
              <li>A sign-in session, for security. It ends when you sign out.</li>
            </ul>
          </Section>

          <Section title="Where">
            <p>Running Planner is hosted using Neon and Vercel, and uses Google for sign-in.</p>
          </Section>

          <Section title="Ads and sharing">
            <p>
              At the moment, Running Planner doesn&apos;t serve ads or use tracking cookies. Your data
              isn&apos;t sold or shared.
            </p>
          </Section>

          <Section title="Who can see your plans">
            <p>
              Only you can see your plans in the app. Soon you&apos;ll be able to share a plan with your coach
              or others.
            </p>
          </Section>

          <Section title="Deleting your data">
            <p>
              <Link href="/account" className="text-blue-600 hover:text-blue-800">
                Account
              </Link>{" "}
              → <strong>Delete my account</strong> removes your account, your plans and your sessions straight
              away. Database backups may keep a copy for a short time.
            </p>
          </Section>
        </div>
      </div>
    </>
  );
}
