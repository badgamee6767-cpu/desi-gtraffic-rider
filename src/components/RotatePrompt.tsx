import { useEffect, useState } from 'react';
import { Maximize2, RotateCw } from 'lucide-react';
import { isMobileDevice, toggleFullscreen } from '../game/mobileUtils';

interface RotatePromptProps {
  isPlaying: boolean;
}

export function RotatePrompt({ isPlaying }: RotatePromptProps) {
  const [shouldShow, setShouldShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const evaluate = () => {
      const mobile = isMobileDevice();
      const portrait = window.innerHeight > window.innerWidth;
      setShouldShow(mobile && portrait && window.innerWidth < 768);
      if (!portrait) {
        setDismissed(false);
      }
    };

    evaluate();
    window.addEventListener('resize', evaluate);
    window.addEventListener('orientationchange', evaluate);
    return () => {
      window.removeEventListener('resize', evaluate);
      window.removeEventListener('orientationchange', evaluate);
    };
  }, []);

  if (!shouldShow || (dismissed && !isPlaying)) return null;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#05070c]/96 p-6 text-center">
      <div className="flex max-w-xs flex-col items-center rounded-2xl border border-amber-400/35 bg-[#080b12] p-6 shadow-2xl">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/12 text-amber-400">
          <RotateCw className="h-8 w-8 animate-spin" style={{ animationDuration: '4.5s' }} />
        </div>

        <h2 className="mt-4 font-display text-xl font-black uppercase tracking-wide text-white">
          Rotate Your Phone
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Turn your phone <strong className="text-amber-300">horizontally (Landscape)</strong> for full-screen highway vision and wider thumb controls.
        </p>

        <button
          type="button"
          onClick={() => {
            toggleFullscreen().catch(() => {});
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider text-black transition hover:from-amber-400 hover:to-orange-400"
        >
          <Maximize2 className="h-4 w-4" />
          Fullscreen Landscape
        </button>

        {!isPlaying && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="mt-2.5 w-full rounded-xl border border-white/15 bg-[#0b1019] px-4 py-2 text-[11px] font-bold text-slate-300 transition hover:text-white"
          >
            Continue Anyway
          </button>
        )}
      </div>
    </div>
  );
}
