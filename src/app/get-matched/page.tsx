import type { Metadata } from 'next';
import Link from 'next/link';
import { Users, CheckCircle, Shield } from 'lucide-react';
import GetMatchedForm from './GetMatchedForm';
import { SITE_URL } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Get Matched — Find Your Cybersecurity Provider',
  description:
    'Tell us what you need and we\'ll match you with relevant cybersecurity providers using fit and profile-status signals.',
  alternates: { canonical: `${SITE_URL}/get-matched` },
};

export default function GetMatchedPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="mb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--cyan)]/30 bg-[var(--cyan)]/10 px-4 py-1.5 text-sm text-[var(--cyan)] mb-4">
          <Users className="h-4 w-4" />
          Free Matching Service
        </div>
        <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
          Get Matched with the Right
          <span className="text-[var(--cyan)]"> Cybersecurity Provider</span>
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Describe what you need to find up to 3 potential providers in your selected service category.
          Matches, introductions, and provider responses are not guaranteed.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
          {[
            { icon: CheckCircle, text: 'Up to 3 matched providers' },
            { icon: Shield, text: 'Verification status shown clearly' },
            { icon: Users, text: 'Contact sharing with matched providers' },
          ].map((item) => (
            <div key={item.text} className="flex items-center gap-1.5">
              <item.icon className="h-4 w-4 text-[var(--cyan)]" />
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-8 rounded-xl border border-border bg-card p-6 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">How matching works</h2>
        <p className="mt-3">
          CyberBench is operated by VISO Group. Your request is matched only to claimed providers
          in the selected service category. Matching considers service fit, provider profile status,
          and same-state availability. Claimed Basic providers are eligible. Priority is Founding, then Featured, then Verified, then Basic, as
          described on the <Link href="/pricing" className="text-[var(--cyan)] hover:underline">provider pricing page</Link>.
        </p>
        <p className="mt-3">
          If providers match, CyberBench shares your submitted contact and project details with up
          to three of them through attempted email notifications. Email acceptance does not confirm delivery. Verification status is shown
          separately, and buyers remain responsible for provider diligence. If no provider matches,
          the request is recorded for follow-up.
        </p>
      </div>

      <GetMatchedForm />
    </div>
  );
}
