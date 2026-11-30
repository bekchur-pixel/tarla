import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {attachGamingChair,prepareGamingChair} from '../src/game/gamingChair';
import {createStreamerModel} from '../src/game/streamerModel';
import {attachRealisticAvatar} from '../src/game/realisticAvatar';
test('chair seat is aligned beneath the character and faces the camera',()=>{
  const chair=prepareGamingChair(new THREE.Group());
  chair.updateMatrix();
  const seat=new THREE.Vector3(0,2.05,0).applyMatrix4(chair.matrix);
  assert.ok(seat.y>1.75&&seat.y<1.85);
});
test('loading a gaming chair hides the old chair and preserves the desk',()=>{
  const callbacks:((value:any)=>void)[]=[];
  const original=GLTFLoader.prototype.load;
  const rig=createStreamerModel();
  try {
    GLTFLoader.prototype.load=((url:any,onLoad:any)=>callbacks.push(onLoad)) as any;
    const chair=attachGamingChair(rig.root,error=>assert.fail(error));
    callbacks[0]({scene:new THREE.Group()});
    assert.equal(rig.root.children[0].visible,false);assert.equal(rig.root.children[1].visible,false);
    assert.equal(rig.root.children[2].visible,true);
    const avatar=attachRealisticAvatar(rig,error=>assert.fail(error));
    assert.equal(rig.root.children[0].visible,false,'starting avatar loading does not re-enable old chair');
    assert.ok(rig.root.getObjectByName('imported-gaming-chair')?.visible);
    const bands=rig.root.getObjectByName('microphone-rgb');assert.ok(bands);
    assert.equal(bands.children.filter(c=>c.name.startsWith('microphone-rgb-band')).length,3);
    for(const object of bands.children)if(object instanceof THREE.Mesh)assert.equal(object.material.toneMapped,false);
    chair.dispose();avatar.dispose();
  }finally{GLTFLoader.prototype.load=original;}
});
