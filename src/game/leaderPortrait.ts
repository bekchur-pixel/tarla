import * as THREE from 'three';
import type { HarvestLeaderboardEntry } from '../types/game';
export type PortraitLeader = Pick<HarvestLeaderboardEntry,'username'|'avatarUrl'|'color'> & {role?:'host'};

export function createLeaderPortrait() {
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=768;
  const ctx=canvas.getContext('2d')!;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  let version=0,key='',disposed=false;
  const draw=(leader?:PortraitLeader,image?:HTMLImageElement)=>{
    ctx.fillStyle='#141224';ctx.fillRect(0,0,640,768);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fcd34d';ctx.font='bold 58px sans-serif';ctx.fillText(leader?.role==='host'?'YAYINCI':'TARLA LİDERİ',320,58,600);
    ctx.fillStyle=leader?.color||'#4c1d95';ctx.fillRect(40,116,560,560);
    if(image) {
      const side=Math.min(image.naturalWidth,image.naturalHeight);
      ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,40,116,560,560);
    } else {
      ctx.fillStyle='#fff';ctx.font='bold 250px sans-serif';ctx.fillText(leader?.username.trim().charAt(0).toLocaleUpperCase('tr-TR')||'?',320,390,500);
    }
    ctx.fillStyle='#ede9fe';ctx.font='bold 48px sans-serif';ctx.fillText(leader?.username?'@'+leader.username:leader?.role==='host'?'Yayıncı bekleniyor':'Lider bekleniyor',320,723,600);
    texture.needsUpdate=true;
  };
  draw();
  return {
    texture,
    setLeader(leader?:PortraitLeader) {
      const next=leader?leader.username+'|'+(leader.avatarUrl??'')+'|'+leader.color+'|'+(leader.role??'leader'):'';
      if(disposed || next===key)return;
      key=next;const current=++version;draw(leader);
      if(!leader?.avatarUrl)return;
      const image=new Image();image.crossOrigin='anonymous';
      image.onload=()=>{if(!disposed && version===current && image.naturalWidth && image.naturalHeight)draw(leader,image);};
      image.onerror=()=>{ /* Keep the leader's initial if the avatar cannot load. */ };
      image.src='/api/avatar-proxy?url='+encodeURIComponent(leader.avatarUrl);
    },
    dispose(){disposed=true;version++;texture.dispose();},
  };
}
