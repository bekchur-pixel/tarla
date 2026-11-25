import type { RoastBanner } from '../types/game';

interface RoastFeedProps {
  banners: RoastBanner[];
}

export function RoastFeed({ banners }: RoastFeedProps) {
  if (banners.length === 0) return null;

  return (
    <div className="pointer-events-none mx-auto flex flex-col items-center gap-1 w-full max-w-md">
      {banners.map((b) => {
        const tone =
          b.kind === 'boss'
            ? 'bg-rose-950/95 border-rose-400 text-rose-100'
            : b.kind === 'troll'
              ? 'bg-amber-950/92 border-amber-400 text-amber-100'
              : b.kind === 'save'
                ? 'bg-emerald-950/92 border-emerald-400 text-emerald-100'
                : 'bg-slate-900/92 border-slate-500 text-slate-100';

        return (
          <div
            key={b.id}
            className={`animate-pop-in border rounded-xl px-3 py-1.5 shadow-lg text-xs font-medium text-center ${tone}`}
          >
            <span className="font-bold">@{b.username}</span>{' '}
            <span>{b.text}</span>
          </div>
        );
      })}
    </div>
  );
}
