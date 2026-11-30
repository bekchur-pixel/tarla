import type { YouTubeLiveStatus } from '../types/game';
export function SubscriberGoal({status}:{status?:YouTubeLiveStatus}) {
  const goal=500,count=status?.subscriberCount;
  const progress=count===undefined?0:Math.min(100,count/goal*100);
  return <div aria-label="500 abone hedefi" className="rounded-xl border border-red-400/40 bg-slate-950/80 p-3 text-white shadow-lg">
    <div className="flex items-center justify-between gap-2"><p className="text-[clamp(10px,1.5vh,17px)] font-black text-red-200">ABONE HEDEFİ</p><p className="font-mono text-[clamp(15px,2.3vh,26px)] font-black tabular-nums">{count===undefined?'—':count.toLocaleString('tr-TR')} <span className="text-slate-400">/ 500</span></p></div>
    <div role="progressbar" aria-label="Abone hedefi ilerlemesi" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={count===undefined?undefined:Math.min(count,goal)} className="my-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-red-500 to-rose-300 transition-[width] duration-700" style={{width:progress+'%'}}/></div>
    <p className="text-[clamp(9px,1.3vh,14px)] font-bold text-slate-300">{status?.subscriberError??(status?.subscribersHidden?'Abone sayısı gizli':count===undefined?'YouTube bağlantısı bekleniyor':status?.state!=='connected'?'Son alınan abone sayısı':count>=goal?'500 aboneye ulaştık! Teşekkürler!':`Hedefe ${goal-count} abone kaldı · Birlikte büyüyelim!`)}</p>
  </div>;
}
