import {naturalVoiceStatus} from '../game/naturalVoicePlayer';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {chooseCharacterVoice} from '../game/characterVoice';
export function CharacterVoicePicker({value,onChange,female=false}:{value?:string;onChange:(value:string)=>void;female?:boolean}) {
  const status=useSyncExternalStore(naturalVoiceStatus.subscribe,naturalVoiceStatus.getSnapshot);
  const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
  useEffect(()=>{if(!('speechSynthesis' in window))return;const refresh=()=>setVoices(window.speechSynthesis.getVoices());refresh();window.speechSynthesis.addEventListener('voiceschanged',refresh);return()=>window.speechSynthesis.removeEventListener('voiceschanged',refresh);},[]);
  const selected=chooseCharacterVoice(voices,female,value);
  if(female)return <div className="rounded-lg border border-cyan-300/20 bg-slate-900 p-2 text-xs text-cyan-100"><p className="font-bold">Emel · Doğal Türkçe kadın sesi</p><p className="mt-1 text-[10px] text-slate-400">İnternet gerekir. Seslendirilecek metin Microsoft ses servisine gönderilir.</p>{status&&<p role="status" className="mt-1 text-[11px] text-amber-200">{status}</p>}</div>;
  return <label className="rounded-lg border border-cyan-300/20 bg-slate-900 p-2 text-xs text-cyan-100">Karakter sesi
    <select aria-label="Karakter sesi" value={value??''} onChange={event=>onChange(event.target.value)} className="mt-1 w-full rounded bg-slate-950 p-2 text-white">
      <option value="">{female?'Otomatik · Kadın Türkçe öncelikli':'Otomatik · Türkçe'}</option>
      {voices.filter(voice=>voice.lang.toLowerCase().startsWith('tr')).map(voice=><option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}</option>)}
    </select>
    <span className="mt-1 block text-[10px] text-slate-400">{selected?'Seçilen ses: '+selected.name:'Tarayıcı ses listesi bekleniyor.'}{female&&selected&&/tolga|male|erkek/i.test(selected.name)?' Şu anda kadın Türkçe ses listelenmiyor.':''}</span>
  </label>;
}
