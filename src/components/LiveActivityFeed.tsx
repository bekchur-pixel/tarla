import type { StreamEventPayload, TikTokConnectionStatus } from '../types/game';
import { MANUAL_SPEECH_PREFIX } from '../game/gamerReactions';
export type ActivityItem={id:string;username:string;text:string;kind:string;timestamp:number;simulated?:boolean;platform?:string};
export function activityFromEvent(event:StreamEventPayload):ActivityItem|null {
  if(event.giftJoin||event.action==='like_wave')return null;
  const manual=event.source==='simulator'&&event.label.startsWith(MANUAL_SPEECH_PREFIX);
  const gift=Boolean(event.giftName||event.giftId);
  const kind=manual?'Anons':gift?'Hediye':event.action==='follow_drop'?'Takip':'Yorum';
  const text=manual?event.label.slice(MANUAL_SPEECH_PREFIX.length):gift?`${event.giftName??event.label} ×${event.amount??1}`:event.action==='follow_drop'?'Yayıncıyı takip etti':event.detail??event.label;
  return {id:event.id,username:event.username,text,kind,timestamp:event.timestamp,simulated:event.source==='simulator',platform:event.source==='youtube'?'YouTube':event.source==='tiktok'?'TikTok':undefined};
}
export function LiveActivityFeed({items,connection,onClear}:{items:ActivityItem[];connection:TikTokConnectionStatus;onClear:()=>void}) {
  return <aside aria-label="Canlı yayın olay akışı" className="fixed bottom-4 right-3 top-4 z-20 hidden w-[calc(50vw-28vh-24px)] max-w-[360px] flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950/95 shadow-xl min-[1100px]:flex">
    <div className="border-b border-white/10 p-3"><div className="flex items-center justify-between"><h2 className="text-sm font-black text-cyan-200">Canlı olay akışı</h2><button onClick={onClear} className="cursor-pointer text-xs text-slate-400 hover:text-white">Temizle</button></div><p className="mt-1 text-xs text-slate-300">{connection.state==='connected'?'● Bağlı':connection.state==='connecting'?'Bağlanıyor…':connection.state==='error'?'Bağlantı hatası':'○ Bağlı değil'} {connection.username&&`· @${connection.username}`} · {connection.viewerCount} izleyici</p>{connection.errorMessage&&<p className="mt-1 text-xs text-rose-300">{connection.errorMessage}</p>}</div>
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      {!items.length&&<p className="p-2 text-xs text-slate-500">Yorumlar, takipler ve hediyeler burada görünecek. Beğeni kayıtları gizli.</p>}
      {items.filter(item=>item.kind!=='Beğeni').map(item=><div key={item.id} className="mb-2 rounded-lg border border-white/5 bg-white/[0.03] p-2"><div className="flex items-center justify-between gap-1 text-[10px]"><span className={item.kind==='Hediye'?'font-bold text-amber-300':item.kind==='Yorum'?'font-bold text-cyan-300':'font-bold text-violet-300'}>{item.kind}{item.simulated?' · Simülasyon':''}</span><time className="text-slate-500">{new Date(item.timestamp).toLocaleTimeString('tr-TR')}</time></div><p className="mt-1 break-all text-xs font-bold text-white">@{item.username}</p><p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-slate-300">{item.text}</p></div>)}
    </div><p className="border-t border-white/10 p-2 text-[10px] text-slate-500">Son 150 olay · En yeni üstte</p>
  </aside>;
}
