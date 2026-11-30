import { useState, useSyncExternalStore } from 'react';
import { voiceDictation } from '../game/voiceDictation';
import type { ActionType } from '../types/game';
import { MANUAL_SPEECH_PREFIX } from '../game/gamerReactions';

export function CharacterSpeechBox({onSimulate}:{onSimulate:(action:ActionType,label:string,username?:string)=>void}) {
  const [text,setText]=useState('');
  const [sent,setSent]=useState(false);
  const voice=useSyncExternalStore(voiceDictation.subscribe,voiceDictation.getSnapshot);
  const send=(message:string)=>{if(!message.trim())return;onSimulate('chat_command',MANUAL_SPEECH_PREFIX+message.trim(),'yayıncı');setText('');setSent(true);};
  const listen=(continuous:boolean)=>{
    if(voice.active&&voice.continuous===continuous){voiceDictation.cancel();return;}
    setSent(false);voiceDictation.start(send,continuous);
  };
  return <form className="flex flex-col gap-1.5 rounded-xl border border-cyan-400/40 bg-slate-950 p-2" onSubmit={event=>{
    event.preventDefault();if(!text.trim())return;
    send(text);
  }}>
    <label htmlFor="character-speech" className="text-xs font-bold text-cyan-200">Karaktere söylettir</label>
    <div className="grid grid-cols-2 gap-1.5">
      <button type="button" aria-pressed={voice.active&&!voice.continuous} onClick={()=>listen(false)} className="cursor-pointer rounded-lg bg-cyan-700 px-2 py-2 text-xs font-bold text-white">{voice.active&&!voice.continuous?'Tek dinlemeyi kapat':'Tek dinleme'}</button>
      <button type="button" aria-pressed={voice.active&&voice.continuous} onClick={()=>listen(true)} className="cursor-pointer rounded-lg bg-violet-700 px-2 py-2 text-xs font-bold text-white">{voice.active&&voice.continuous?'Sürekli dinlemeyi kapat':'Sürekli dinleme'}</button>
    </div>
    <p className="text-[10px] text-slate-400">Tek dinleme: bir cümleni okur ve durur. Sürekli dinleme: duraksadığında okur, karakter bitirince yeniden dinler. Aktif düğmeye tekrar basarak kapatabilirsin. İki mod da sessiz ağız hareketi mikrofonunu kapatır. Ses tanıma için tarayıcının internet hizmeti kullanılabilir.</p>
    {voice.listening&&<p role="status" className="text-xs text-violet-200">Dinleniyor… {voice.text}</p>}
    {voice.active&&!voice.listening&&<p role="status" className="text-xs text-violet-200">{voice.waiting?'Karakter konuşuyor · Bitince yeniden dinleyecek':'Dinleme yeniden açılıyor…'}</p>}
    {voice.error&&<p role="alert" className="text-xs text-rose-300">{voice.error}</p>}
    <textarea id="character-speech" aria-label="Karakterin okuyacağı mesaj" rows={3} maxLength={500} disabled={voice.active} value={voice.active?voice.text:text} onChange={event=>{setText(event.target.value);setSent(false);}} placeholder="Yaz veya mikrofondan söyle…" className="w-full resize-y rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white" onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}/>
    <div className="flex items-center justify-between gap-2"><span className="text-[10px] text-slate-400">Enter: gönder · Shift+Enter: yeni satır</span><button type="submit" disabled={voice.active||!text.trim()} className="cursor-pointer rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Seslendir</button></div>
    {sent&&<p role="status" className="text-[11px] text-cyan-200">Konuşma sırasına eklendi. Sesin açık olduğundan emin ol.</p>}
  </form>;
}
