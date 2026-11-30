import { CharacterVoicePicker } from './CharacterVoicePicker';
import { useEffect, useState } from 'react';
import { parseYouTubeSource } from '../hooks/useYouTubeMusic';
import { CharacterSpeechBox } from './CharacterSpeechBox';
import { MicrophoneControls } from './MicrophoneControls';
import type { ActionType, GameSettings } from '../types/game';
export function GamerSimulator({onSimulate,settings,onUpdateSettings,embedded=false,v2=false}:{onSimulate:(action:ActionType,label:string,username?:string,amount?:number)=>void;settings:GameSettings;onUpdateSettings:(patch:Partial<GameSettings>)=>void;embedded?:boolean;v2?:boolean}) {
  const [name,setName]=useState('emre.yldz48');
  const [chat,setChat]=useState('selam');
  const [video,setVideo]=useState(settings.gamerBackgroundVideo ? 'https://youtu.be/'+settings.gamerBackgroundVideo : '');
  const [videoError,setVideoError]=useState('');
  useEffect(()=>{if(!settings.gamerBackgroundVideo)setVideo('');},[settings.gamerBackgroundVideo]);
  return <div className="flex flex-col gap-2">
    {!embedded&&<CharacterSpeechBox onSimulate={onSimulate}/>}
    {!embedded&&<MicrophoneControls/>}
    <CharacterVoicePicker female={v2} value={settings.gamerVoiceURI} onChange={gamerVoiceURI=>onUpdateSettings({gamerVoiceURI})}/>
    <p className="text-sm font-bold text-violet-200">Oyuncu Karakteri</p>
    <button onClick={()=>onUpdateSettings({gamerRoom:true,gamerBackgroundVideo:'',greenScreen:false})} className="cursor-pointer rounded-lg border border-violet-300/40 bg-violet-950 px-2 py-2 text-xs font-bold text-violet-100">bekchurjk oyuncu odasını göster</button>
    <form onSubmit={e=>{e.preventDefault();const source=parseYouTubeSource(video);if(!source?.videoId){setVideoError('Geçerli bir YouTube video bağlantısı gir.');return;}setVideoError('');onUpdateSettings({gamerBackgroundVideo:source.videoId,greenScreen:false});}} className="flex flex-col gap-1.5 rounded-xl border border-violet-400/30 bg-slate-900 p-2">
      <label className="text-xs font-bold text-violet-200">Sessiz video arka planı<input aria-label="YouTube arka plan bağlantısı" type="text" value={video} onChange={e=>setVideo(e.target.value)} placeholder="YouTube video bağlantısı" className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2 py-2 text-xs text-white"/></label>
      <div className="grid grid-cols-2 gap-1.5"><button type="submit" className="cursor-pointer rounded-lg bg-violet-600 px-2 py-2 text-xs font-bold text-white">Videoyu göster</button><button type="button" onClick={()=>{onUpdateSettings({gamerBackgroundVideo:''});setVideo('');setVideoError('');}} className="cursor-pointer rounded-lg bg-slate-700 px-2 py-2 text-xs text-white">Videoyu kaldır</button></div>
      <p className="text-[10px] text-slate-400">Video sesi daima kapalıdır. Karakterin konuşmaları devam eder.</p>
      {videoError && <p role="alert" className="text-xs text-amber-200">{videoError}</p>}
    </form>
    {!embedded && <p className="text-xs leading-relaxed text-slate-300">Live Studio’da bu görüntüyü ayrı kaynak olarak ekleyip oyun görüntünün üstüne veya altına yerleştir. H ile paneli gizleyebilirsin.</p>}
    {!embedded && <label className="text-xs text-violet-200">Yayın yerleşimi<select aria-label="Karakter yayın yerleşimi" value={settings.gamerLayout??'half'} onChange={e=>onUpdateSettings({gamerLayout:e.target.value as 'half'|'full'|'side'})} className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-2 text-white"><option value="half">Üst / alt yarım · 1920 × 540</option><option value="full">Tam yayın · 1920 × 1080</option><option value="side">Sağ / sol yarım · 960 × 1080</option></select></label>}
    {!embedded && <p className="text-[11px] text-slate-400">16:9 yayının üst veya alt yarısı için 1920 × 540 kullan. Live Studio’da kaynağın en-boy oranını koruyarak boyutlandır; köşeden büyütüp küçült.</p>}
    <button onClick={()=>onSimulate('chat_command','Komik hareket',name)} className="rounded-lg border border-fuchsia-400/50 bg-fuchsia-950 px-2 py-2 text-xs font-bold text-fuchsia-100 cursor-pointer">Komik hareket yap</button>
    <button onClick={()=>onSimulate('chat_command','Espri yap',name)} className="rounded-lg border border-amber-300/50 bg-amber-950 px-2 py-2 text-xs font-bold text-amber-100 cursor-pointer">Espri yap / sohbet et</button>
    <button onClick={()=>onSimulate('chat_command','Fıkra anlat',name)} className="rounded-lg border border-amber-300/50 bg-amber-950 px-2 py-2 text-xs font-bold text-amber-100 cursor-pointer">Fıkra anlat</button>
    <button onClick={()=>onUpdateSettings({gamerChatter:settings.gamerChatter===false})} className="rounded-lg border border-violet-300/40 bg-violet-950 px-2 py-2 text-xs font-bold text-violet-100 cursor-pointer">Otomatik muhabbet: {settings.gamerChatter===false?'Kapalı':'Açık'}</button>
    <p className="text-[11px] text-slate-400">Konuşma bitince 6–14 saniye dinlenip muhabbete devam eder. Bekchur’a takılır, fıkra anlatır. Hediyede gözlük takıp koltuğa yaslanır.</p>
    <label className="text-xs text-slate-300">Test kullanıcı adı<input aria-label="Karakter test kullanıcı adı" value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-2 text-white"/></label>
    <form onSubmit={e=>{e.preventDefault();onSimulate('chat_command',chat,name.trim()||'izleyici');}} className="flex gap-1.5"><input aria-label="Karakter test yorumu" value={chat} onChange={e=>setChat(e.target.value)} placeholder="selam / merhaba" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-2 text-xs text-white"/><button className="cursor-pointer rounded-lg bg-violet-600 px-2 text-xs font-bold text-white">Yorumu gönder</button></form>
    <button onClick={()=>onSimulate('chat_command','Hediye anonsu',name)} className="rounded-lg border border-rose-300/40 bg-rose-950 px-2 py-2 text-xs font-bold text-rose-100 cursor-pointer">Hediye desteği iste</button>
    <button onClick={()=>onUpdateSettings({gamerAutoGifts:settings.gamerAutoGifts===false})} className="rounded-lg border border-rose-300/40 bg-slate-900 px-2 py-2 text-xs font-bold text-rose-200 cursor-pointer">Otomatik hediye çağrısı: {settings.gamerAutoGifts===false?'Kapalı':'Açık'}</button>
    <div className="grid grid-cols-2 gap-2">
      <button onClick={()=>onSimulate('follow_drop','Takip',name.trim()||'izleyici')} className="rounded-lg bg-violet-600 px-2 py-2 text-xs font-bold text-white cursor-pointer">Takip geldi</button>
      <button onClick={()=>onSimulate('troll_army','Gül',name.trim()||'izleyici')} className="rounded-lg bg-rose-700 px-2 py-2 text-xs font-bold text-white cursor-pointer">Gül geldi</button>
      <button onClick={()=>onSimulate('random_gift','Rosa',name.trim()||'izleyici')} className="rounded-lg bg-rose-800 px-2 py-2 text-xs font-bold text-white cursor-pointer">Rosa · 6x hız</button>
      <button onClick={()=>onSimulate('random_gift','Çay',name.trim()||'izleyici')} className="rounded-lg bg-amber-800 px-2 py-2 text-xs font-bold text-white cursor-pointer">Çay geldi</button>
      <button onClick={()=>onSimulate('chat_command','Beğeni anonsu',name.trim()||'izleyici')} className="rounded-lg bg-sky-800 px-2 py-2 text-xs font-bold text-white cursor-pointer">Beğeni iste</button>
    </div>
    <button onClick={()=>onUpdateSettings({gamerAutoLikes:settings.gamerAutoLikes===false})} className="rounded-lg border border-white/20 bg-slate-900 px-2 py-2 text-xs font-bold text-violet-200 cursor-pointer">Otomatik beğeni çağrısı: {settings.gamerAutoLikes===false?'Kapalı':'Açık'}</button>
    <button onClick={()=>onUpdateSettings({greenScreen:!settings.greenScreen,gamerBackgroundVideo:''})} className="rounded-lg border border-emerald-500/50 bg-emerald-950 px-2 py-2 text-xs font-bold text-emerald-200 cursor-pointer">Yeşil perde: {settings.greenScreen?'Açık':'Kapalı'}</button>
    <p className="text-[11px] text-slate-400">Takipte ve selamda el sallar, hediyede sevinir. Canlı bağlantıda 60–90 saniyede bir destek ister: iki hediye çağrısı, bir beğeni çağrısı. İkisini ayrı ayrı kapatabilirsin. Kısa fıkralar muhabbetlere karışır.</p>
  </div>;
}
