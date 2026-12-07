import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ShieldCheck, PlayCircle, Trophy, Activity, ArrowRight } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  async function handleGoogleSignIn() {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#111315] flex flex-col">
      <header className="border-b border-[#E4E2DC] bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0">
            FHSU Rodeo HEART Lab
          </span>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="px-4 py-2 bg-[#111315] text-white text-sm font-medium rounded-lg hover:bg-[#262A2F] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 flex flex-col gap-10">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-6 py-2">
            <p className="text-xs font-medium text-[#767D89] tracking-wide">
              Fort Hays State University · Department of Health & Human Performance
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#111315] leading-[1.12]">
              Peak Performance in the Arena.
            </h1>
            <p className="text-base text-[#4B515C] leading-relaxed max-w-xl">
              Track before-and-after physical readiness, watch event-specific lifting and barn coaching videos, and compete on the team leaderboard across our 8-week dual-facility conditioning study.
            </p>

            {errorMsg && (
              <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#C88A11] hover:bg-[#AD750B] text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
              >
                <span>{loading ? 'Connecting...' : 'Sign In with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#767D89]">
                Athletes & HEART Lab researchers use FHSU or personal Google accounts
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#E4E2DC] bg-[#111315] min-h-[300px] lg:min-h-[380px]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_rodeo_arena_1796665293706.jpg"
                alt="Collegiate rodeo arena chutes at golden hour"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1C1F24] to-[#111315] flex items-center justify-center p-8 text-center text-white/80 text-sm">
                FHSU Rodeo Arena Conditioning Study
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-6">
              <p className="text-xs font-medium text-[#F5C249] mb-1">
                8-Week Dual-Facility Protocol
              </p>
              <p className="text-white font-display text-lg font-semibold">
                Tiger Fitness Center Strength · Rodeo Facility Applied Breakouts
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col gap-2.5">
            <Activity className="w-5 h-5 text-[#C88A11]" />
            <h2 className="font-display font-semibold text-base">Before & After Check-Ins</h2>
            <p className="text-sm text-[#4B515C] leading-relaxed">
              Log mood, energy, NRS-11 pain, soreness, confidence, RPE, and injury modifications in under a minute.
            </p>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col gap-2.5">
            <PlayCircle className="w-5 h-5 text-[#C88A11]" />
            <h2 className="font-display font-semibold text-base">Video Form Coaching</h2>
            <p className="text-sm text-[#4B515C] leading-relaxed">
              Every lift and barn drill includes instructional videos, easy/hard variations, and why it matters in the arena.
            </p>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col gap-2.5">
            <Trophy className="w-5 h-5 text-[#C88A11]" />
            <h2 className="font-display font-semibold text-base">Team Leaderboard</h2>
            <p className="text-sm text-[#4B515C] leading-relaxed">
              Compete across points, weekly streaks, challenge games, and event groups with flexible privacy aliases.
            </p>
          </div>

          <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#C88A11]" />
            <h2 className="font-display font-semibold text-base">IRB-Protected Research</h2>
            <p className="text-sm text-[#4B515C] leading-relaxed">
              Personal identities stay private while HEART Lab staff track adherence and export de-identified CSV data.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
