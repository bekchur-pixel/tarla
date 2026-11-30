import type { GamerSnapshot } from '../game/GamerEngine';
export function GamerHud({hud,wide=false,compact=false}:{hud:GamerSnapshot;wide?:boolean;compact?:boolean}) {
  if(!hud.reaction) return null;
  if(compact)return <div role="status" className="pointer-events-none absolute inset-x-1 bottom-1 z-20 rounded-lg border border-white/20 bg-slate-950/90 px-2 py-1 text-center"><p className="line-clamp-3 text-[10px] font-semibold leading-tight text-white">{hud.reaction.text}</p></div>;
  return <div className={wide ? 'pointer-events-none absolute left-2 top-2 z-20 w-[25%]' : 'pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-center'}>
    <div key={hud.reaction.id} role="status" className="max-w-lg rounded-2xl border border-white/25 bg-slate-950/95 px-3 py-2 text-center shadow-xl">
      <p className="text-xs font-extrabold uppercase tracking-widest text-violet-300">{hud.reaction.kind==='gift'?'Hediye geldi!':hud.reaction.kind==='follow' || hud.reaction.kind==='greeting'?'Hoş geldin!':hud.reaction.kind==='chatter'?'Oyuncu muhabbeti':hud.reaction.kind==='support'?'Destek zamanı':'Tam gaz devam!'}</p>
      <p className="mt-1 text-sm font-bold text-white">{hud.reaction.text}</p>
    </div>
  </div>;
}
