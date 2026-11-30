import * as THREE from 'three';
import { createLeaderPortrait, type PortraitLeader } from './leaderPortrait';
import { createBroadcastClock } from './broadcastClock';

export function createGamerRoom(): THREE.Group & { animateNeon: (time:number,broadcastSeconds?:number)=>void;setLeader:(leader?:PortraitLeader)=>void;disposePortrait:()=>void;setWideLayout:(wide:boolean,combined?:boolean,showClock?:boolean)=>void } {
  const root=new THREE.Group();
  const material=(color:number,glow=false)=>new THREE.MeshStandardMaterial({color,roughness:0.8,...(glow?{emissive:color,emissiveIntensity:1.4}:{})});
  const wall=material(0x19182b),floor=material(0x242135),black=material(0x10101b),wood=material(0x44374f),violet=material(0x9a5cff,true),cyan=material(0x53d9ff,true),gold=material(0xf5bd58);
  const box=(w:number,h:number,d:number,mat:THREE.Material,x:number,y:number,z:number)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);root.add(mesh);return mesh;
  };
  box(80,9,0.25,wall,0,3,-3.5);
  box(80,0.16,40,floor,0,-0.18,3);
  // Floor boards, skirting and a soft dark rug under the gaming desk.
  for(let i=-14;i<=14;i++) box(0.018,0.01,24,black,i,-0.09,3);
  box(80,0.12,0.05,violet,0,0.12,-3.33);
  box(8,0.02,5.7,material(0x2a2545),0,-0.08,0.4);
  box(8,0.025,0.035,cyan,0,-0.06,3.22);
  // Acoustic wall panels, angled in a zigzag pattern.
  for(let i=0;i<7;i++) {
    const tile=box(0.72,1.05,0.14,i%2?material(0x302b49):material(0x252139),0.6+i*0.82,3.35,-3.25);
    tile.rotation.z=(i%2?1:-1)*0.08;
  }
  // Readable neon channel sign, deliberately offset so the character never covers it.
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=384;
  const ctx=canvas.getContext('2d')!;
  ctx.clearRect(0,0,1536,384);ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 200px sans-serif';ctx.shadowColor='#a855f7';ctx.shadowBlur=32;ctx.fillStyle='#c4b5fd';
  ctx.fillText('bekchurjk',768,180,1440);ctx.shadowBlur=12;ctx.fillStyle='#f5f3ff';ctx.fillText('bekchurjk',768,180,1440);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.8,1.45),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  sign.position.set(-7.3,3.9,-3.27);root.add(sign);
  box(5.9,0.035,0.03,cyan,-7.3,3.22,-3.25);
  box(0.035,1.6,0.03,violet,-10.4,3.9,-3.24);
  // Floating shelves: game boxes, small trophy and a gamepad.
  for(const y of [1.5,2.6]) box(4.3,0.15,0.65,wood,-4.6,y,-3.08);
  for(let i=0;i<8;i++) box(0.19,0.58+(i%3)*0.06,0.32,material([0x7c3aed,0x0ea5e9,0xec4899,0xf59e0b][i%4]),-6.3+i*0.27,1.9,-3);
  box(0.58,0.1,0.45,black,-4.1,1.65,-2.95);box(0.12,0.38,0.12,gold,-4.1,1.9,-2.95);
  const cup=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.12,0.35,12),gold);cup.position.set(-4.1,2.15,-2.95);root.add(cup);
  const pad=box(0.85,0.3,0.28,black,-5.8,2.86,-2.92);pad.rotation.z=-0.14;
  box(0.1,0.2,0.05,cyan,-6.02,2.88,-2.75);box(0.2,0.07,0.05,cyan,-6.02,2.88,-2.73);
  for(const x of [-5.55,-5.4]) box(0.07,0.07,0.06,violet,x,2.9,-2.73);
  // Poster, speakers and neon wall strips to balance the right side of the room.
  const portraitFrame=box(2.6,3,0.1,black,4.6,2.9,-3.25);
  const portrait=createLeaderPortrait();
  const photo=new THREE.Mesh(new THREE.PlaneGeometry(2.35,2.78),new THREE.MeshBasicMaterial({map:portrait.texture}));
  photo.position.set(4.6,2.9,-3.12);root.add(photo);
  const clock=createBroadcastClock();clock.update(0);
  const clockFace=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.65),new THREE.MeshBasicMaterial({map:clock.texture}));
  clockFace.position.set(4.6,4.8,-3.08);root.add(clockFace);
  const portraitTrim=box(2.55,0.04,0.05,violet,4.6,1.42,-3.1);
  const strips: THREE.Mesh<THREE.BoxGeometry,THREE.MeshStandardMaterial>[]=[];
  for(let i=0;i<5;i++) {
    const strip=box(0.045,1.1,0.04,material(i%2?0x53d9ff:0x9a5cff,true),2+i*0.7,4.8+(i%2)*0.15,-3.25);
    strip.rotation.z=i%2?0.65:-0.65;
    strips.push(strip as THREE.Mesh<THREE.BoxGeometry,THREE.MeshStandardMaterial>);
  }
  const fill=new THREE.PointLight(0x9a5cff,15,15);fill.position.set(-4,3,-2);root.add(fill);
  const sweeps=[-1,1].map(side=>{
    const spot=new THREE.SpotLight(side<0?0xa855f7:0x38bdf8,22,22,0.48,0.9,1.4);
    spot.position.set(side*7,5.4,1);spot.target.position.set(side*3,2.6,-3.3);
    root.add(spot,spot.target);return spot;
  });
  return Object.assign(root,{setWideLayout(wide:boolean,combined=false,showClock=true){
    clockFace.visible=showClock;
    for(const item of [portraitFrame,photo,portraitTrim]){item.position.x=wide?2.6:4.6;item.visible=!combined;}
    clockFace.position.set(combined?2.8:wide?2.6:4.6,combined?4.2:4.8,-3.08);
    clockFace.scale.setScalar(combined?1.5:1);
  },setLeader:portrait.setLeader,disposePortrait:portrait.dispose,animateNeon(time:number,broadcastSeconds=0){
    clock.update(broadcastSeconds);
    strips.forEach((strip,index)=>{
      const phase=time*0.65-index*0.6;
      strip.position.x=2+index*0.7+Math.sin(time*0.38)*0.3;
      strip.rotation.z=(index%2?0.65:-0.65)+Math.sin(phase)*0.17;
      strip.material.color.setHSL(0.55+(Math.sin(time*0.24-index*0.5)+1)*0.12,0.85,0.65);
      strip.material.emissive.copy(strip.material.color);
      strip.material.emissiveIntensity=0.85+(Math.sin(phase)+1)*0.4;
    });
    sweeps.forEach((light,index)=>{
      light.target.position.x=Math.sin(time*0.32+index*Math.PI)*8;
      light.target.position.y=2.7+Math.sin(time*0.23+index)*0.7;
      light.color.setHSL(0.56+(Math.sin(time*0.18+index)+1)*0.11,0.9,0.65);
      light.intensity=18+Math.sin(time*0.5+index)*3;
    });
    fill.intensity=13+Math.sin(time*0.45)*2;
  }});
}
