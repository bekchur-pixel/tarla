import { useEffect, useRef } from 'react';
import { loadYouTubeIframeApi } from '../hooks/useYouTubeMusic';

export function GamerVideoBackground({videoId}:{videoId:string}) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!host.current) return;
    let stopped=false;
    let player: InstanceType<NonNullable<Window['YT']>['Player']> | undefined;
    let muteTimer:number|undefined;
    const element=document.createElement('div');host.current.appendChild(element);
    const silence=()=>{try {player?.mute();player?.setVolume(0);} catch { /* iframe may be shutting down */ }};
    loadYouTubeIframeApi().then(YT=>{
      if(stopped)return;
      player=new YT.Player(element,{
        width:'100%',height:'100%',videoId,
        playerVars:{autoplay:1,mute:1,controls:0,disablekb:1,playsinline:1,loop:1,playlist:videoId,rel:0,origin:window.location.origin},
        events:{
          onReady:()=>{if(stopped)return;silence();player?.playVideo();muteTimer=window.setInterval(silence,1000);},
          onStateChange:()=>silence(),
          onError:()=>console.warn('Bu video burada oynatılamıyor. Başka bir YouTube videosu deneyebilirsin.'),
        },
      });
    }).catch(()=>{if(!stopped)console.warn('YouTube videosu yüklenemedi. Bağlantıyı kontrol et.');});
    return()=>{stopped=true;window.clearInterval(muteTimer);player?.destroy();element.remove();};
  },[videoId]);
  return <div className="pointer-events-none absolute inset-0 overflow-hidden bg-slate-950" aria-label="Sessiz YouTube arka planı">
    {/* Overscan the background so the player title and controls sit outside the visible frame. */}
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{width:'max(calc(100cqw + 249px), calc(177.78cqh + 249px))',height:'max(calc(100cqh + 140px), calc(56.25cqw + 140px))'}} ref={host}/>
    <div aria-hidden="true" className="absolute inset-0" style={{background:'linear-gradient(to bottom, transparent 30%, rgba(0,0,0,0.15) 48%, rgba(0,0,0,0.75) 75%, #000 100%)'}}/>
  </div>;
}
