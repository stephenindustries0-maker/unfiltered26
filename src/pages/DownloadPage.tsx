
import React from 'react';
import { Clock, Smartphone, Sparkles, ShieldCheck } from 'lucide-react';

interface DownloadPageProps {
  session: any;
  apkUrl: string;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function DownloadPage(_props: DownloadPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 space-y-12">

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">

        <div className="lg:col-span-7 space-y-6">

          <p className="text-xs font-extrabold uppercase tracking-wider text-[#58A700]">
            UNFILTERED26 · ANDROID EXPERIENCE
          </p>

          <h1 className="font-display font-black text-4xl sm:text-6xl text-[#3C3C3C] leading-[1.08]">
            Something exciting is coming.
          </h1>

          <p className="text-sm sm:text-lg font-medium text-[#777777] max-w-xl leading-relaxed">
            We're working on bringing Unfiltered26 to Android.
            Get ready for a new way to connect, discover and
            experience everything Unfiltered26 has to offer.
          </p>

          <div className="pt-2">
            <div className="rounded-2xl border-2 border-[#E5A400] bg-[#FFF8DF] px-6 py-4 inline-flex items-center gap-3">
              <Clock className="w-6 h-6 text-[#E5A400]" />
              <div>
                <p className="font-display font-black text-sm text-[#3C3C3C]">
                  ANDROID APP
                </p>
                <p className="text-xs font-bold text-[#A77B00]">
                  COMING SOON
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#777777]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#58CC02]" />
              Built with care
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#E5A400]" />
              Something worth waiting for
            </span>
          </div>

        </div>

        <div className="lg:col-span-5 flex justify-center">

          <div className="card-duo p-8 w-full max-w-sm bg-white flex flex-col items-center gap-6">

            <div className="w-36 h-36 rounded-[2rem] bg-[#EEFAD9] flex items-center justify-center">
              <Smartphone
                className="w-20 h-20 text-[#58A700]"
                strokeWidth={1.7}
              />
            </div>

            <div className="text-center">
              <h2 className="font-display font-black text-xl text-[#3C3C3C]">
                Unfiltered26 Android
              </h2>

              <p className="text-sm font-medium text-[#777777] mt-2">
                A new experience is on its way.
              </p>
            </div>

            <div className="w-full rounded-2xl bg-[#F7F7F7] border-2 border-[#E5E5E5] px-4 py-4 text-center">
              <p className="font-display font-extrabold text-sm text-[#3C3C3C]">
                Launch announcement coming soon
              </p>
            </div>

          </div>

        </div>

      </section>

      <section className="card-duo p-6 sm:p-8 text-center space-y-3">
        <Sparkles className="w-8 h-8 text-[#58CC02] mx-auto" />

        <h2 className="font-display font-black text-2xl text-[#3C3C3C]">
          The experience doesn't stop here.
        </h2>

        <p className="text-sm font-medium text-[#777777] max-w-xl mx-auto leading-relaxed">
          You can continue enjoying Unfiltered26 on the web
          while we prepare the Android experience.
        </p>
      </section>

    </div>
  );
}
