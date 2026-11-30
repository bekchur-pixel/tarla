import * as THREE from 'three';
export function formatBroadcastTime(seconds:number):string {
  const total=Math.max(0,Math.floor(seconds));
  return [Math.floor(total/3600),Math.floor(total/60)%60,total%60].map(part=>String(part).padStart(2,'0')).join(':');
}
export function createBroadcastClock() {
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
  const ctx=canvas.getContext('2d')!;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  let previous='';
  return {texture,update(seconds:number){
    const text=formatBroadcastTime(seconds);if(text===previous)return;previous=text;
    ctx.fillStyle='#10101b';ctx.fillRect(0,0,768,192);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
    ctx.font='bold 30px sans-serif';ctx.fillText('YAYIN SÜRESİ',384,35);
    ctx.font='bold 104px monospace';ctx.fillText(text,384,121,740);
    texture.needsUpdate=true;
  }};
}
