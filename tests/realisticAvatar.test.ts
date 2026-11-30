import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { aimAvatarBone } from '../src/game/realisticAvatar';

test('downloaded character retains skinning, facial bones and embedded textures', () => {
  const bytes=readFileSync(new URL('../public/models/modern-female.glb',import.meta.url));
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const jointNames=new Set(gltf.skins[0].joints.map((id:number)=>gltf.nodes[id].name));
  for(const name of ['head','jaw','lip_under','eye_l','eye_r','thigh_l','calf_r','upperarm_l'])assert.ok(jointNames.has(name),name);
  assert.ok(gltf.meshes[0].primitives.every((p:any)=>p.attributes.JOINTS_0!==undefined&&p.attributes.WEIGHTS_0!==undefined));
  assert.ok(gltf.images.length>=6&&gltf.images.every((image:any)=>image.bufferView!==undefined&&!image.uri));
});
test('seated bone aiming respects a rotated and scaled imported parent', () => {
  const parent=new THREE.Group();parent.rotation.set(0.5,0.2,-0.3);parent.scale.setScalar(0.01);
  const bone=new THREE.Bone();bone.quaternion.setFromEuler(new THREE.Euler(-0.4,0.3,0.6));parent.add(bone);
  const target=new THREE.Vector3(0,-0.1,1).normalize();
  aimAvatarBone(bone,target);
  const actual=new THREE.Vector3(0,1,0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(actual.distanceTo(target)<1e-6);
  assert.ok(Math.abs(bone.scale.x-1)<1e-8);
});
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attachRealisticAvatar } from '../src/game/realisticAvatar';
import { createStreamerModel } from '../src/game/streamerModel';

test('real avatar jaw hinges vertically, hands rest low and idle torso moves', async () => {
  const bytes=readFileSync(new URL('../public/models/modern-female.glb',import.meta.url));
  const oldLength=bytes.readUInt32LE(12);
  const json=JSON.parse(bytes.subarray(20,20+oldLength).toString());
  // Texture decoding needs a browser; keep original geometry, skin weights and skeleton for this test.
  json.materials=json.materials.map((m:any)=>({name:m.name}));delete json.images;delete json.textures;delete json.samplers;
  const encoded=Buffer.from(JSON.stringify(json));const padded=Buffer.alloc(Math.ceil(encoded.length/4)*4,32);encoded.copy(padded);
  const bin=bytes.subarray(20+oldLength),header=Buffer.alloc(20);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(20+padded.length+bin.length,8);header.writeUInt32LE(padded.length,12);header.write('JSON',16);
  const clean=Buffer.concat([header,padded,bin]);
  const asset=await new GLTFLoader().parseAsync(clean.buffer.slice(clean.byteOffset,clean.byteOffset+clean.byteLength),'');
  const original=GLTFLoader.prototype.load;
  const rig=createStreamerModel();
  let controller:ReturnType<typeof attachRealisticAvatar>;
  try {
    GLTFLoader.prototype.load=((url:any,onLoad:any)=>onLoad(asset)) as any;
    controller=attachRealisticAvatar(rig,message=>assert.fail(message));
  } finally {GLTFLoader.prototype.load=original;}
  const find=(name:string)=>{const bone=rig.root.getObjectByName(name);assert.ok(bone,name);return bone;};
  assert.ok(find('broadcast-microphone').scale.x<=0.6);
  controller.update(2);rig.root.updateWorldMatrix(true,true);
  for(const name of ['hand_l','hand_r'])assert.ok(find(name).getWorldPosition(new THREE.Vector3()).y<2.25);
  const jaw=find('jaw'),rest=jaw.quaternion.clone(),world=jaw.getWorldQuaternion(new THREE.Quaternion());
  const spine=find('spine_02').quaternion.clone();
  const upperarm=find('upperarm_l').quaternion.clone();
  rig.mouth.scale.y=6;controller.update(2);
  assert.ok(spine.angleTo(find('spine_02').quaternion)<1e-6,'mouth pulses do not shake the torso');
  assert.ok(upperarm.angleTo(find('upperarm_l').quaternion)<1e-6,'mouth pulses do not shake the arms');
  assert.ok(rest.angleTo(jaw.quaternion)>0.001&&rest.angleTo(jaw.quaternion)<0.15,'jaw opening is smoothed');
  const change=rest.invert().multiply(jaw.quaternion);
  const hinge=new THREE.Vector3(change.x,change.y,change.z).normalize().applyQuaternion(world);
  assert.ok(hinge.x>0.98,'jaw opens around horizontal axis, rather than sideways');
  controller.update(4);
  assert.ok(spine.angleTo(find('spine_02').quaternion)>0.005,'torso is animated');
  controller.startSpeech('uuuuu','chatter',5);
  controller.update(5,0.1);
  const roundedLip=find('lip_up_2_l').position.clone();
  controller.startSpeech('iiiii','greeting',6);
  controller.update(6,0.1);
  assert.ok(roundedLip.distanceTo(find('lip_up_2_l').position)>0.01,'rounded and spread vowels move lip corners differently');
  controller.stopSpeech();
  controller.dispose();
});
