import { SpeechArticulation } from './speechArticulation';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeChickenObject } from './chickenModels';
import type { createStreamerModel } from './streamerModel';

type Rig = ReturnType<typeof createStreamerModel>;
export function aimAvatarBone(bone: THREE.Bone, direction: THREE.Vector3): void {
  bone.updateWorldMatrix(true, false);
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const current = new THREE.Vector3(0, 1, 0).applyQuaternion(world);
  world.premultiply(new THREE.Quaternion().setFromUnitVectors(current.normalize(), direction.clone().normalize()));
  const parent = bone.parent?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
  bone.quaternion.copy(parent.invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}
export function attachRealisticAvatar(rig: Rig, onError: (message: string) => void) {
  let disposed = false;
  let avatar: THREE.Group | undefined;
  let mouthOpening = 0;
  let round=0, wide=0, closed=0, expression=0;
  let speechKind='chatter';
  let expressionSeed=0,question=false;
  const articulation=new SpeechArticulation();
  const restTranslations=new Map<string,THREE.Vector3>();
  const translationBases=new Map<string,THREE.Matrix3>();
  let leftGestureLevel = 0;
  let rightGestureLevel = 0;
  const bones = new Map<string, THREE.Bone>();
  const rests = new Map<string, THREE.Quaternion>();
  const rgbRings:Array<THREE.MeshBasicMaterial|THREE.SpriteMaterial>=[];
  let glowTexture:THREE.DataTexture|undefined;
  let microphoneGlow:THREE.Sprite|undefined;
  const rgbSpillLights:THREE.PointLight[]=[];
  const holder = new THREE.Group();holder.name='realistic-streamer-avatar';
  const axes = new Map<string, THREE.Vector3[]>();
  const delta = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const restPosition = new THREE.Vector3();
  const microphone = rig.root.getObjectByName('broadcast-microphone');
  if(microphone) {
    // Scale around the mic capsule, then bring it closer to the speaker's mouth.
    const pivot=new THREE.Vector3(-0.63,2.9,1.02);
    microphone.scale.setScalar(0.58);
    microphone.position.copy(pivot).multiplyScalar(1-0.58).add(new THREE.Vector3(0.16,0.16,-0.68));
  }
  const pose = (name: string, x: number, y = 0, z = 0) => {
    const bone = bones.get(name), rest = rests.get(name), basis = axes.get(name);
    if (bone && rest && basis) {
      // Imported joints have different local axes; animate in the avatar's rest-frame directions.
      delta.identity();
      delta.multiply(rotation.setFromAxisAngle(basis[0],x));
      delta.multiply(rotation.setFromAxisAngle(basis[1],y));
      delta.multiply(rotation.setFromAxisAngle(basis[2],z));
      bone.quaternion.copy(rest).multiply(delta).normalize();
    }
  };
  if(microphone) {
    const lighting=new THREE.Group();lighting.name='microphone-rgb';
    lighting.position.set(-0.63,2.9,1.02);lighting.rotation.z=-0.3;
    microphone.add(lighting);
    for(const [index,y] of [-0.22,-0.06,0.11].entries()) {
      const color=new THREE.Color().setHSL(index/3,1,0.58);
      const material=new THREE.MeshBasicMaterial({color,toneMapped:false,side:THREE.DoubleSide});
      const band=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.065,40,1,true),material);
      band.name='microphone-rgb-band-'+index;band.position.y=y;
      lighting.add(band);rgbRings.push(material);
    }
    // A soft additive halo gives the light bands a visible glow without washing out the face.
    const size=32,pixels=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const index=(y*size+x)*4;const radius=Math.hypot((x+0.5-size/2)/(size/2),(y+0.5-size/2)/(size/2));
      pixels[index]=pixels[index+1]=pixels[index+2]=255;
      pixels[index+3]=Math.round(Math.max(0,1-radius)**3*90);
    }
    glowTexture=new THREE.DataTexture(pixels,size,size);glowTexture.needsUpdate=true;
    const glowMaterial=new THREE.SpriteMaterial({map:glowTexture,color:0x22ddff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const glow=new THREE.Sprite(glowMaterial);glow.name='microphone-rgb-glow';glow.scale.set(0.9,0.95,1);
    lighting.add(glow);rgbRings.push(glowMaterial);microphoneGlow=glow;
    // Local light spill reaches the mic casing, hands and chair without casting animated shadows.
    const micLight=new THREE.PointLight(0x33bbff,0.18,1.5,2);
    micLight.name='microphone-rgb-spill';micLight.position.copy(new THREE.Vector3(-0.36,3.07,0.43).sub(microphone.position).divide(microphone.scale));
    const deskLight=new THREE.PointLight(0xb86cff,0.1,1.8,2);
    deskLight.name='microphone-desk-spill';deskLight.position.copy(new THREE.Vector3(-0.38,2.5,0.65).sub(microphone.position).divide(microphone.scale));
    microphone.add(micLight);microphone.add(deskLight);rgbSpillLights.push(micLight,deskLight);
  }
  const offsetBone=(name:string,x:number,y:number,z:number)=>{
    const bone=bones.get(name),rest=restTranslations.get(name),basis=translationBases.get(name);
    if(bone&&rest&&basis)bone.position.copy(rest).add(new THREE.Vector3(x,y,z).applyMatrix3(basis));
  };
  for(const [index,child] of rig.root.children.entries())child.visible=child.name==='broadcast-microphone'||child.name==='imported-gaming-chair'||(index<3&&!child.userData.replacedByChair);
  new GLTFLoader().load('/models/modern-female.glb', gltf => {
    if (disposed) { disposeChickenObject(gltf.scene); return; }
    avatar=gltf.scene;
    avatar.traverse(object => {
      if (object instanceof THREE.Bone) bones.set(object.name,object);
      if (object instanceof THREE.Mesh) {
        object.frustumCulled=false;
        for (const material of Array.isArray(object.material)?object.material:[object.material]) {
          if(material instanceof THREE.MeshStandardMaterial) {
            material.envMapIntensity=0.45;
            if (/hair|eyelash/i.test(material.name)) {material.transparent=false;material.alphaTest=0.4;material.side=THREE.DoubleSide;}
          }
        }
      }
    });
    holder.add(avatar);
    holder.scale.setScalar(1.95);
    rig.root.add(holder);
    holder.updateWorldMatrix(true,true);
    // Seat the existing skeleton; retain the original mesh and skin weights.
    const directions: Array<[string,number,number,number]> = [
      ['thigh_l',0,-0.12,1],['thigh_r',0,-0.12,1],
      ['calf_l',0,-1,0.06],['calf_r',0,-1,0.06],
      ['upperarm_l',0.12,-1,0.1],['upperarm_r',-0.12,-1,0.1],
      ['lowerarm_l',-0.25,-0.85,0.45],['lowerarm_r',0.25,-0.85,0.45],
      ['hand_l',-0.12,-0.35,1],['hand_r',0.12,-0.35,1],
    ];
    for (const [name,x,y,z] of directions) { const bone=bones.get(name);if(bone)aimAvatarBone(bone,new THREE.Vector3(x,y,z)); }
    const head=bones.get('head');
    if(head) {
      holder.updateWorldMatrix(true,true);
      const headPosition=head.getWorldPosition(new THREE.Vector3());
      holder.position.add(new THREE.Vector3(-headPosition.x,3.4-headPosition.y,-headPosition.z));
    }
    holder.updateWorldMatrix(true,true);
    restPosition.copy(holder.position);
    for(const [name,bone] of bones) {
      rests.set(name,bone.quaternion.clone().normalize());
      restTranslations.set(name,bone.position.clone());
      const parentMatrix=bone.parent?.matrixWorld??new THREE.Matrix4();
      translationBases.set(name,new THREE.Matrix3().setFromMatrix4(parentMatrix).invert());
      const inverse=bone.getWorldQuaternion(new THREE.Quaternion()).invert();
      axes.set(name,[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)].map(axis=>axis.applyQuaternion(inverse).normalize()));
    }
    // Keep the desk, chair and microphone. All old human geometry becomes a hidden animation driver.
    for(const child of rig.root.children)child.visible=child===holder||child.name==='broadcast-microphone'||child.name==='imported-gaming-chair'||(rig.root.children.indexOf(child)<3&&!child.userData.replacedByChair);
  },undefined,error => { if(!disposed)onError('Hazır karakter yüklenemedi. Sayfayı yenileyip yeniden dene.'); });
  return {
    startSpeech(text:string,kind:string,time:number,rate=1){speechKind=kind;question=text.includes('?');expressionSeed=[...text].reduce((sum,c)=>sum+c.charCodeAt(0),0)%37;articulation.start(text,time,rate);},
    speechBoundary(index:number,time:number){articulation.boundary(index,time);},
    stopSpeech(){articulation.stop();},
    update(time:number, dt=1/60) {
      if(!avatar||disposed)return;
      rgbRings.forEach((material,index)=>{
        material.color.setHSL((time*0.045+index/3)%1,0.9,0.6);

      });
      const pulse=0.92+Math.sin(time*1.3)*0.08;
      if(microphoneGlow) {
        microphoneGlow.scale.set(0.9*pulse,0.95*pulse,1);
        (microphoneGlow.material as THREE.SpriteMaterial).opacity=0.7+0.12*Math.sin(time*1.3);
      }
      rgbSpillLights.forEach((light,index)=>{
        light.color.setHSL((time*0.045+index*0.38)%1,0.85,0.6);
        light.intensity=(index===0?0.18:0.1)*pulse;
      });
      const opening=THREE.MathUtils.clamp((rig.mouth.scale.y-1)/5,0,1);
      const breath=Math.sin(time*1.65);
      const step=THREE.MathUtils.clamp(dt,0,0.1);
      const shape=articulation.active?articulation.sample(time):{jaw:opening,round:opening*(0.3+0.2*Math.sin(time*3.7)),wide:opening*(0.25+0.2*Math.cos(time*2.9)),closed:0};
      mouthOpening=THREE.MathUtils.damp(mouthOpening,shape.jaw,22,step);
      round=THREE.MathUtils.damp(round,shape.round,18,step);
      wide=THREE.MathUtils.damp(wide,shape.wide,18,step);
      closed=THREE.MathUtils.damp(closed,shape.closed,24,step);
      const cheerful=['gift','follow','greeting','likes'].includes(speechKind);
      expression=THREE.MathUtils.damp(expression,articulation.active?(cheerful?0.65:0.25):0.05,3,step);
      holder.position.copy(restPosition);
      holder.position.y+=breath*0.008;
      holder.position.x+=Math.sin(time*0.43)*0.012;
      pose('spine_01',breath*0.012,Math.sin(time*0.35)*0.018,Math.sin(time*0.5)*0.014);
      pose('spine_02',Math.sin(time*0.8)*0.014,Math.sin(time*0.6)*0.018);
      pose('spine_03',breath*0.012,Math.sin(time*0.48)*0.016,Math.sin(time*0.65)*0.012);
      pose('neck_01',Math.sin(time*0.9)*0.012);
      pose('head',rig.head.rotation.x*0.45,rig.head.rotation.y*0.65,rig.head.rotation.z*0.5);
      // The hinge is the avatar's horizontal axis, regardless of the imported jaw joint orientation.
      pose('jaw',mouthOpening*0.18);
      // Separate upper/lower lip and corner controls: rounded vowels, stretched vowels, lip closure.
      const lipForward=round*0.005;
      offsetBone('lip_up',0,-closed*0.001,lipForward);
      offsetBone('lip_under',0,closed*0.004,lipForward);
      for(const side of [-1,1]) {
        const suffix=side>0?'l':'r';
        const spread=side*(wide*0.004-round*0.003);
        const lift=expression*0.003;
        offsetBone('lip_up_1_'+suffix,spread*0.5,lift-closed*0.001,lipForward);
        offsetBone('lip_up_2_'+suffix,spread,lift,lipForward*0.7);
        offsetBone('lip_under_'+suffix,spread*0.6,lift+closed*0.003,lipForward);
      }
      // Slow, slightly asymmetric brows and small eye movements, independent of mouth pulses.
      offsetBone('eyebrow_l',0,expression*(question?0.009:0.003)+Math.sin((time+expressionSeed)*1.1)*0.0007,0);
      offsetBone('eyebrow_r',0,expression*0.0025+Math.sin((time+expressionSeed)*0.83+0.6)*0.0006,0);
      pose('eye_l',Math.sin(time*0.7)*0.012,Math.sin((time+expressionSeed)*0.49)*0.025);
      pose('eye_r',Math.sin(time*0.7)*0.012,Math.sin(time*0.49)*0.025);
      const blinkPhase=(time+0.23*Math.sin(time*0.31))%4.9;
      const blink=blinkPhase>4.65?Math.sin((blinkPhase-4.65)/0.25*Math.PI):0;
      for(const suffix of ['l','r']) {
        offsetBone('eyelashes_01_'+suffix,0,-blink*0.009,0);
        offsetBone('eyelashes_02_'+suffix,0,blink*0.002,0);
      }
      const cycle=time%18;
      const idleGesture=cycle>12&&cycle<15?Math.sin((cycle-12)/3*Math.PI):0;
      const greeting=THREE.MathUtils.clamp((rig.leftHand.position.y-2.1)/1.7,0,1);
      const leftTarget=Math.max(greeting,idleGesture*0.2);
      leftGestureLevel=THREE.MathUtils.damp(leftGestureLevel,leftTarget,5,step);
      const leftGesture=leftGestureLevel;
      const rightTarget=cycle>6&&cycle<9?Math.sin((cycle-6)/3*Math.PI)*0.15:0;
      rightGestureLevel=THREE.MathUtils.damp(rightGestureLevel,rightTarget,5,step);
      const rightGesture=rightGestureLevel;
      pose('clavicle_l',0,0,breath*0.006);pose('clavicle_r',0,0,-breath*0.006);
      pose('upperarm_l',-leftGesture*0.5,0,-leftGesture*0.12);
      pose('lowerarm_l',-leftGesture*0.65,Math.sin(time*2.5)*leftGesture*0.08);
      pose('upperarm_r',-rightGesture*0.45,0,rightGesture*0.1);
      pose('lowerarm_r',-rightGesture*0.6);
      pose('hand_l',0,0,Math.sin(time*1.4)*leftGesture*0.08);
      pose('hand_r',0,0,-Math.sin(time*1.3)*rightGesture*0.08);
    },
    dispose() {
      disposed=true;
      glowTexture?.dispose();
      for(const light of rgbSpillLights)light.removeFromParent();
      if(microphoneGlow)(microphoneGlow.material as THREE.SpriteMaterial).dispose();
      // The engine disposes the scene meshes; also release imported texture maps.
      avatar?.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();});
    },
  };
}
