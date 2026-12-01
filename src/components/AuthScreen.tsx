import { useState } from 'react';
import { ArrowRight, Clock, Layers, TrendingUp } from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { useLanguage } from '../context/LanguageContext';

const DESK_IMAGE_URL = '/src/assets/images/editorial_study_desk_1796031775176.jpg';

export function AuthScreen() {
  const { signInWithGoogle, authError } = useCadence();
  const { language, setLanguage, t } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    await signInWithGoogle();
    setSigningIn(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex flex-col">
      {/* Minimal editorial header */}
      <header className="w-full max-w-[1240px] mx-auto px-6 md:px-10 py-6 flex items-center justify-between gap-8">
        <span className="font-serif text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
          {t.brand}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="inline-flex items-center p-0.5 bg-[#F3EFE7] border border-[#E6DFD3] rounded-lg"
            role="group"
            aria-label={t.nav.language}
          >
            <button
              type="button"
              onClick={() => setLanguage('vi')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'vi'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'en'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? t.auth.signingIn : t.auth.signIn}
          </button>
        </div>
      </header>

      {/* Main 2-column split */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 md:px-10 py-8 lg:py-12 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left column: Editorial copy + primary sign-in action */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#C2593E] mb-4">{t.auth.kicker}</p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-[#1C1917] leading-[1.15] mb-6 max-w-xl">
              {t.auth.headline}
            </h1>
            <p className="text-base text-[#57534E] leading-relaxed mb-8 max-w-lg">
              {t.auth.description}
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold text-white bg-[#C2593E] hover:bg-[#A6472F] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.7 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.12 3.2 3.03 7.29 3.03 12.5s4.09 9.3 9.14 9.3c5.27 0 8.77-3.71 8.77-8.94 0-.6-.06-1.06-.15-1.76Z"
                  />
                </svg>
                {signingIn ? t.auth.connecting : t.auth.continueGoogle}
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <span className="text-xs text-[#8A8277]">{t.auth.syncNote}</span>
            </div>

            {authError && (
              <p
                role="alert"
                className="text-sm text-[#9E3E26] bg-[#F6E6E0] border border-[#E8C2B5] rounded-lg px-4 py-3 mb-8 max-w-lg"
              >
                {authError}
              </p>
            )}

            {/* Concise 3-pillar proof strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-[#E6DFD3]">
              <div>
                <div className="flex items-center gap-2 text-[#1C1917] font-semibold text-sm mb-1.5">
                  <Layers className="w-4 h-4 text-[#C2593E] shrink-0" />
                  <span>{t.auth.pillar1Title}</span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {t.auth.pillar1Desc}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-[#1C1917] font-semibold text-sm mb-1.5">
                  <Clock className="w-4 h-4 text-[#C2593E] shrink-0" />
                  <span>{t.auth.pillar2Title}</span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {t.auth.pillar2Desc}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-[#1C1917] font-semibold text-sm mb-1.5">
                  <TrendingUp className="w-4 h-4 text-[#C2593E] shrink-0" />
                  <span>{t.auth.pillar3Title}</span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {t.auth.pillar3Desc}
                </p>
              </div>
            </div>
          </div>

          {/* Right column: Archival editorial desk photograph */}
          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#F3EFE7] relative min-h-[320px] lg:min-h-[480px]">
              {!imgFailed ? (
                <img
                  src={DESK_IMAGE_URL}
                  alt="Warm sunlit study desk with an open practice notebook, fountain pen, and brass mechanical timer"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#F3EFE7] to-[#E9E1D3]">
                  <Clock className="w-10 h-10 text-[#C2593E] mb-4" />
                  <p className="font-serif text-xl text-[#1C1917]">{t.auth.fallbackTitle}</p>
                  <p className="text-sm text-[#57534E] mt-2 max-w-xs">
                    {t.auth.fallbackDesc}
                  </p>
                </div>
              )}

              {/* Subtle measured caption overlay at bottom */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1917]/80 via-[#1C1917]/40 to-transparent p-6 pt-16 text-white">
                <p className="text-xs text-white/80 mb-1">{t.auth.exampleLabel}</p>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-serif text-lg font-medium">{t.auth.exampleSkill}</p>
                  <p className="font-mono text-sm tabular-nums text-white/95">
                    {t.auth.exampleProgress}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
