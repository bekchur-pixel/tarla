import type { HarvestHudSnapshot } from '../types/game';

export function NextFarmEvent({farm}:{farm:HarvestHudSnapshot}) {
  const events=[
    {name:'Altın Tavuk',active:farm.chicken?.phase==='active',seconds:farm.chicken?.seconds,waiting:farm.chicken?.phase==='waiting',hint:'Yakala +1.000 puan'},
    {name:'Deli Traktör',active:farm.tractor?.phase==='active',seconds:farm.tractor?.seconds,waiting:farm.tractor?.phase==='waiting',hint:'Çarpılma −100 puan'},
    {name:'Tavuk Kaçışı',active:farm.flock?.active,seconds:farm.flock?.seconds,waiting:!farm.flock?.active,hint:'Her tavuk +50 puan'},
  ];
  const current=events.find(event=>event.active);
  const next=events.filter(event=>event.waiting && event.seconds!==undefined).sort((a,b)=>a.seconds!-b.seconds!)[0];
  const event=current??next;
  return <div aria-label="Tarla etkinlikleri" className="rounded-lg border border-violet-400/40 bg-slate-950/95 p-2 text-center shadow-lg">
    <p className="text-[9px] font-bold uppercase tracking-wide text-violet-200">{current?'Şimdi oynanıyor':'Sıradaki etkinlik'}</p>
    <p className="mt-1 text-xs font-black text-amber-200">{event?.name??'Etkinlik bekleniyor'}</p>
    <p role="timer" className="my-1 font-mono text-2xl font-black tabular-nums text-white">{event?`${Math.max(0,Math.ceil(event.seconds??0))} sn`:'—'}</p>
    <p className="text-[10px] font-bold text-cyan-100">{event?.hint}</p>
    <p className="mt-2 text-[8px] leading-relaxed text-slate-400">Altın Tavuk · Deli Traktör · Tavuk Kaçışı</p>
  </div>;
}
