import { useEffect, useState, type ReactNode } from 'react';
import type { GameMode, YouTubeLiveStatus } from '../types/game';
export function YouTubeLivePanel({status,onSwitchMode,children}:{status:YouTubeLiveStatus;onSwitchMode:(mode:GameMode)=>void;children?:ReactNode}){
  const [url,setUrl]=useState(status.videoId?'https://youtube.com/watch?v='+status.videoId:'');
  const [apiKey,setApiKey]=useState('');
  const [configured,setConfigured]=useState(false);
  const [communityLikes,setCommunityLikes]=useState(true);
  const [pollSeconds,setPollSeconds]=useState(15);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{let cancelled=false;fetch('/api/youtube/status').then(r=>r.json()).then(data=>{if(!cancelled)setConfigured(Boolean(data.configured));}).catch(()=>{});return()=>{cancelled=true;};},[]);
  const connect=async()=>{
    setBusy(true);setError('');
    try {const response=await fetch('/api/youtube/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,apiKey,communityLikes,pollSeconds})});const data=await response.json();if(!response.ok)throw new Error(data.error??'Bağlantı kurulamadı.');setApiKey('');onSwitchMode('combined');}
    catch(error){setError(error instanceof Error?error.message:'Sunucuya ulaşılamadı.');}finally{setBusy(false);}
  };
  return <div className="flex flex-col gap-2 text-xs text-slate-200">
    <p className="text-sm font-black text-red-300">YouTube Live · Tarla + Yayıncı</p>
    <button onClick={()=>onSwitchMode('combined')} className="cursor-pointer rounded-lg bg-red-700 p-2 font-bold text-white">Tarla + yayıncı ekranını aç</button>
    <form className="flex flex-col gap-2 rounded-xl border border-red-400/30 bg-slate-900 p-2" onSubmit={e=>{e.preventDefault();void connect();}}>
      <label>Canlı yayın bağlantısı<input aria-label="YouTube canlı yayın bağlantısı" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://youtube.com/live/..." className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white"/></label>
      <label>YouTube Data API v3 anahtarı<input type="password" autoComplete="off" aria-label="YouTube API anahtarı" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={configured?'Sunucudaki anahtar kullanılabilir':'API anahtarını gir'} className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white"/></label>
      <p className="text-[10px] text-slate-400">Anahtar kaydedilmez ve olay akışına yazılmaz. İstersen .env içine YOUTUBE_API_KEY ekleyebilirsin.</p>
      <label className="flex items-start gap-2"><input type="checkbox" checked={communityLikes} onChange={e=>setCommunityLikes(e.target.checked)}/>Yeni beğeniler tüm çiftçilere 9 saniye hız versin</label>
      <label>Sohbet kontrol aralığı<select aria-label="YouTube sohbet kontrol aralığı" value={pollSeconds} onChange={e=>setPollSeconds(Number(e.target.value))} className="ml-2 rounded bg-slate-950 p-1"><option value={10}>10 saniye</option><option value={15}>15 saniye</option><option value={30}>30 saniye</option><option value={60}>60 saniye</option></select></label>
      <p className="text-[10px] leading-relaxed text-amber-200">Sohbet sorguları API kotası kullanır. 15 saniyede yaklaşık 1.200 sohbet kotası/saat; yoğun yayında veya düşük kotada aralığı artır. YouTube'un istediği minimum aralığa uyulur.</p>
      <div className="grid grid-cols-2 gap-2"><button disabled={busy||!url.trim()||(!apiKey.trim()&&!configured)} className="cursor-pointer rounded-lg bg-red-600 p-2 font-bold text-white disabled:opacity-40">{busy?'Bağlanıyor…':'YouTube’a bağlan'}</button><button type="button" disabled={busy} onClick={async()=>{setError('');try{const r=await fetch('/api/youtube/disconnect',{method:'POST'});if(!r.ok)throw Error();}catch{setError('Bağlantı kesilemedi.');}}} className="cursor-pointer rounded-lg bg-slate-700 p-2">Bağlantıyı kes</button></div>
    </form>
    <div className="rounded-lg border border-white/10 p-2"><p className="font-bold">{status.state==='connected'?'● YouTube bağlı':status.state==='connecting'?'Bağlanıyor…':status.state==='error'?'Bağlantı hatası':'YouTube bağlı değil'}</p>{status.title&&<p className="mt-1 break-words">{status.title}</p>}<p className="mt-1 text-slate-400">{status.viewerCount} izleyici · {status.likeCount??'—'} beğeni</p>{(error||status.errorMessage)&&<p role="alert" className="mt-1 text-rose-300">{error||status.errorMessage}</p>}</div>
    <p className="leading-relaxed text-slate-300">“katıl” tarlaya alır. Sonraki farklı yorumlar kişisel sohbet çarpanını artırır. Beğeneni YouTube açıklamadığı için yalnızca toplam artış herkese uygulanır; sayılar yaklaşık dakikada bir kontrol edilir. İlk bağlantıda eski sohbet ve mevcut beğeniler işlem görmez.</p>
    <details className="rounded-lg border border-white/10 p-2"><summary className="cursor-pointer font-bold">İlk kurulum</summary><ol className="mt-2 list-decimal space-y-1 pl-4"><li><a className="text-cyan-300 underline" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">Google Cloud’da YouTube Data API v3</a> etkinleştir.</li><li><a className="text-cyan-300 underline" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">API anahtarı oluştur</a> ve bu API ile sınırla. Sunucu istekleri için web sitesi yönlendiren kısıtı kullanma.</li><li>Sohbeti açık bir canlı yayını başlat, video bağlantısını yukarıya gir.</li></ol><p className="mt-2 text-slate-400">Abone olanların tamamı, yayına giriş/çıkışlar ve kişiye özel beğeniler bu bağlantıdan gelmez. Super Chat / Super Sticker olayları hediye olarak işlenir. TikTok bağlantısı ayrı çalışır.</p></details>
    {children}
  </div>;
}
