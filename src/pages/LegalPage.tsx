import React from 'react';
import { ArrowLeft, ShieldCheck, Scale } from 'lucide-react';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  onNavigate: (path: string) => void;
}

export function LegalPage({ mode, onNavigate }: LegalPageProps) {
  const isPrivacy = mode === 'privacy';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-14 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#777777] hover:text-[#3C3C3C] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Unfiltered26</span>
      </button>

      <article className="card-duo p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EEFAD9] text-[#58A700] flex items-center justify-center shrink-0">
            {isPrivacy ? <ShieldCheck className="w-6 h-6" /> : <Scale className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="font-display font-black text-3xl text-[#3C3C3C]">
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h1>
            <p className="text-xs font-semibold text-[#777777]">
              Effective December 2026 · Unfiltered26 (unfiltered26.vercel.app)
            </p>
          </div>
        </div>

        {isPrivacy ? (
          <div className="space-y-5 text-sm font-medium text-[#555555] leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                1. Zero-Account Privacy
              </h2>
              <p>
                Unfiltered26 does not ask for your email address, phone number, or password. When
                you claim a username, we create a random silent ownership token stored locally in
                your browser (or synced to the Android app) so only you can open your inbox.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                2. Anonymous Sender Metadata &amp; Clue Tiers
              </h2>
              <p>
                To power abuse blocking, rate limiting, and the optional mystery hint chests, we
                process basic technical signals when a message is sent: a one-way salted SHA-256
                hash of the sender IP address (we never store raw IP addresses in the database),
                general device family from the browser User-Agent, approximate city/country from
                edge headers, and send timestamp.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                3. AI Clue Generation
              </h2>
              <p>
                When Tier 3 Detective Owl clues are unlocked, only the message text, prompt,
                general device family, and timing label are sent to our configured AI inference
                provider to generate a harmless two-sentence vibe guess. AI clues are cached so
                they are never regenerated unnecessarily.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                4. Advertising Networks
              </h2>
              <p>
                Unfiltered26 displays banner ads on the web send/sent pages and rewarded video ads
                in the Android APK via Google AdMob (or equivalent networks). Publisher
                authorization is published at <span className="font-mono">/app-ads.txt</span>.
                Third-party ad networks may collect device identifiers in accordance with their
                own privacy policies.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                5. Blocking &amp; Data Deletion
              </h2>
              <p>
                Inbox owners can block abusive senders at any time using the one-tap Block Sender
                button. To request removal of a username or report abuse, contact{' '}
                <span className="font-bold text-[#3C3C3C]">safety@unfiltered26.vercel.app</span>.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-5 text-sm font-medium text-[#555555] leading-relaxed">
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                1. Zero-Tolerance Anti-Bullying Policy
              </h2>
              <p>
                Unfiltered26 is built for fun year-end confessions, campus jokes, and genuine
                questions. Harassment, hate speech, threats, doxxing, extortion, and self-harm
                encouragement are strictly prohibited. Automated filters block severe violations
                before delivery.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                2. Playful Hints Disclaimer
              </h2>
              <p>
                Sender hints (device model, approximate city, timing streak, and AI Detective Owl
                clues) are fun entertainment estimates and do not guarantee real-world identity.
                Never use clues to accuse, harass, or confront someone offline.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                3. Rate Limits &amp; Abuse Reporting
              </h2>
              <p>
                Senders are limited to 5 messages per minute per network hash to prevent spam. If
                you receive harmful content, tap Block Sender immediately and report serious
                safety threats to local authorities and{' '}
                <span className="font-bold text-[#3C3C3C]">safety@unfiltered26.vercel.app</span>.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display font-extrabold text-lg text-[#3C3C3C]">
                4. Age Requirement
              </h2>
              <p>
                You must be at least 13 years old (or the minimum age required in your country) to
                create an Unfiltered26 link or send messages.
              </p>
            </section>
          </div>
        )}
      </article>
    </div>
  );
}
