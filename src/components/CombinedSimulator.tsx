import { SIMULATED_NAMES } from '../game/simulatedNames';
import { useRef, useState } from 'react';
import { SimulatedAudience } from '../game/simulatedAudience';
import { GamerSimulator } from './GamerSimulator';
import { CharacterSpeechBox } from './CharacterSpeechBox';
import { MicrophoneControls } from './MicrophoneControls';
import type { ActionType,GameSettings } from '../types/game';
export function CombinedSimulator({settings,onUpdateSettings,onSimulate,onStartChicken,onStartTractor,onStartFlock,v2=false}:{settings:GameSettings;onUpdateSettings:(patch:Partial<GameSettings>)=>void;onSimulate:(action:ActionType,label:string,username?:string,amount?:number)=>void;onStartChicken:()=>void;onStartTractor:()=>void;onStartFlock:()=>void;v2?:boolean}) {
  const [name,setName]=useState('emre.yldz48');
  const [randomPlayers,setRandomPlayers]=useState(true);
  const audience=useRef(new SimulatedAudience());
  const simulate:typeof onSimulate=(action,label,username,amount)=>{
    const player=randomPlayers?audience.current.next():(username?.trim()||name.trim()||'izleyici');
    audience.current.remember(player);setName(player);
    onSimulate(action,label,player,amount);
  };
  return <div className="flex flex-col gap-2">
    <CharacterSpeechBox onSimulate={onSimulate}/>
    <MicrophoneControls/>
    <p className="text-sm font-bold text-violet-200">Karakter + Tarla{v2?' V2':''} · {settings.combinedLayout==='wide'?'16:9':'9:16'}</p>
    <p className="text-xs text-slate-300">{settings.combinedLayout==='wide'?'Solda tarla, sağda karakter ve liderlik.':'Üstte karakter, altta tarla.'} Bir takip veya hediye iki bölüme de ulaşır; konuşmaları karakter yönetir.</p>
    <label className="flex items-center gap-2 text-xs font-bold text-cyan-200"><input type="checkbox" checked={randomPlayers} onChange={e=>setRandomPlayers(e.target.checked)}/>Farklı oyuncular · arada aynı oyuncu tekrar gelir</label>
    <input aria-label="Birleşik mod test oyuncusu" value={name} onChange={e=>{setName(e.target.value);setRandomPlayers(false);}} className="rounded-lg border border-white/20 bg-slate-900 p-2 text-sm text-white"/>
    <div className="grid grid-cols-2 gap-1.5">
      {([{action:'chat_command',label:'katıl',text:'Tarlaya katıl'},{action:'follow_drop',label:'Takip',text:'Takip geldi'},{action:'like_wave',label:'Beğeni',text:'Beğeni +20'},{action:'troll_army',label:'Gül',text:'Gül · 3x hız'},{action:'random_gift',label:'Rosa',text:'Rosa · 6x hız'},{action:'random_gift',label:'Çay',text:'Çay · 10x hız'},{action:'chat_command',label:'selam',text:'Selam yaz'}] as const).map(button=><button key={button.label} onClick={()=>simulate(button.action,button.label,name.trim()||'izleyici',button.action==='like_wave'?20:1)} className="cursor-pointer rounded-lg bg-slate-800 px-2 py-2 text-xs font-bold text-white">{button.text}</button>)}
    </div>
    <button onClick={()=>{for(let i=0;i<8;i++){audience.current.remember(SIMULATED_NAMES[i]);onSimulate('chat_command','katıl',SIMULATED_NAMES[i]);}}} className="cursor-pointer rounded-lg bg-amber-700 px-2 py-2 text-xs font-bold text-white">8 çiftçiyle örnek yayın</button>
    <div className="grid grid-cols-3 gap-1"><button onClick={onStartChicken} className="cursor-pointer rounded-lg bg-amber-950 p-2 text-[11px] text-amber-100">Altın Tavuk</button><button onClick={onStartTractor} className="cursor-pointer rounded-lg bg-orange-950 p-2 text-[11px] text-orange-100">Traktör</button><button onClick={onStartFlock} className="cursor-pointer rounded-lg bg-orange-950 p-2 text-[11px] text-orange-100">Tavuk Kaçışı</button></div>
    <details className="rounded-xl border border-white/15 p-2"><summary className="cursor-pointer text-xs font-bold text-violet-200">Karakter, oda ve konuşma ayarları</summary><div className="mt-2"><GamerSimulator settings={settings} onUpdateSettings={onUpdateSettings} onSimulate={simulate} embedded v2={v2}/></div></details>
  </div>;
}
