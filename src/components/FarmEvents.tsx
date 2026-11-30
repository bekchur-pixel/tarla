import type { FlockSnapshot } from '../game/chickenFlock';
import { CHICKEN_CATCH_POINTS, type ChickenSnapshot } from '../game/goldenChicken';
import { TRACTOR_HIT_PENALTY, type TractorSnapshot } from '../game/crazyTractor';

export function FarmEvents({ chicken, tractor, flock, compact=false }: { chicken?: ChickenSnapshot; tractor?: TractorSnapshot; flock?: FlockSnapshot; compact?:boolean }) {
  if (!chicken && !tractor && !flock) return null;
  const catchPoints = CHICKEN_CATCH_POINTS.toLocaleString('tr-TR');
  return (
    <div className={'grid grid-cols-3 gap-1.5 '+(compact?'[&>div]:px-1 [&>div]:py-1 [&_p]:text-[9px] [&_p]:mt-0.5 [&_span]:text-[9px]':'')} aria-label="Tarla etkinlikleri">
      <div role="status" className={`min-w-0 rounded-xl border px-1.5 py-2 shadow-lg ${chicken?.phase === 'active' ? 'border-yellow-300 bg-amber-950/95' : chicken?.phase === 'caught' ? 'border-emerald-400 bg-emerald-950/95' : 'border-amber-400/30 bg-slate-950/90'}`}>
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-amber-200">
          <span>🐔 Altın Tavuk</span>
          <span className="font-mono text-xs">{chicken?.phase === 'active' ? `${chicken.seconds} sn` : chicken?.phase === 'waiting' ? tractor?.phase === 'active' || flock?.active ? 'Sırada' : `${chicken.seconds} sn` : chicken?.phase === 'caught' ? `+${catchPoints}` : 'Kaçtı!'}</span>
        </div>
        <p className="mt-1 text-[11px] font-semibold text-amber-100 break-words">{chicken?.phase === 'active' ? 'Kaçıyor! Herkes peşinde!' : chicken?.phase === 'caught' ? `@${chicken.winner} yakaladı!` : 'Yakala, tavuk tacını kap!'}</p>
        <p className="mt-1 text-[11px] leading-snug text-slate-300">Yakala +{catchPoints} · Yumurta +25</p>
        {chicken?.phase === 'active' && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full bg-yellow-300 transition-[width]" style={{ width: `${chicken.seconds / 20 * 100}%` }} /></div>}
      </div>
      <div role="status" className={`min-w-0 rounded-xl border px-1.5 py-2 shadow-lg ${tractor?.phase === 'active' ? 'border-orange-300 bg-orange-950/95' : 'border-orange-400/30 bg-slate-950/90'}`}>
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-orange-200">
          <span>🚜 Deli Traktör</span>
          <span className="font-mono text-xs">{tractor?.phase === 'active' ? `${tractor.seconds} sn` : tractor?.phase === 'finished' ? 'Tosladı!' : chicken?.phase === 'active' || flock?.active ? 'Sırada' : `${tractor?.seconds ?? 90} sn`}</span>
        </div>
        <p className="mt-1 text-[11px] font-semibold text-orange-100 break-words">{tractor?.phase === 'active' ? 'Freni tutmuyor! Kaçışın!' : tractor?.phase === 'finished' ? 'Motor dağıldı, hasada devam!' : 'Traktörden otomatik kaç!'}</p>
        <p className="mt-1 text-[11px] leading-snug text-slate-300">Çarpılma −{TRACTOR_HIT_PENALTY}</p>
        {tractor?.phase === 'active' && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full bg-orange-400 transition-[width]" style={{ width: `${tractor.seconds / 15 * 100}%` }} /></div>}
      </div>
      <div role="status" className={'min-w-0 rounded-xl border px-1.5 py-2 shadow-lg ' + (flock?.active ? 'border-orange-200 bg-orange-950/95' : 'border-orange-200/30 bg-slate-950/90')}>
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-orange-100">
          <span>🐔 Tavuk Kaçışı</span>
          <span className="font-mono text-xs">{flock?.active ? flock.seconds + ' sn' : chicken?.phase === 'active' || tractor?.phase === 'active' ? 'Sırada' : (flock?.seconds ?? 70) + ' sn'}</span>
        </div>
        <p className="mt-1 break-words text-[11px] font-semibold text-orange-100">{flock?.active ? flock.remaining + '/' + flock.total + ' tavuk kaçıyor!' : 'Evden 20–25 tavuk kaçar!'}</p>
        <p className="mt-1 text-[11px] leading-snug text-slate-300">Her tavuk +50</p>
        {flock?.active && flock.lastCatch && <p className="mt-1 truncate text-[10px] text-amber-200">@{flock.lastCatch} yakaladı!</p>}
        {flock?.active && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full bg-orange-200 transition-[width]" style={{ width: (flock.seconds / 28 * 100) + '%' }} /></div>}
      </div>
    </div>
  );
}
