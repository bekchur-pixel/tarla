import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fitGamerCamera,GAMER_BOUNDS } from '../src/game/gamerFraming';
import { GamerEngine } from '../src/game/GamerEngine';
test('character and gestures stay inside half-screen, full-screen and side-screen frames',()=>{
  for(const aspect of [32/9,16/9,8/9,1]) {
    const camera=new THREE.PerspectiveCamera();fitGamerCamera(camera,aspect);
    assert.equal(camera.aspect,aspect);
    for(const x of [GAMER_BOUNDS.min.x,GAMER_BOUNDS.max.x]) for(const y of [GAMER_BOUNDS.min.y,GAMER_BOUNDS.max.y]) for(const z of [GAMER_BOUNDS.min.z,GAMER_BOUNDS.max.z]) {
      const p=new THREE.Vector3(x,y,z).project(camera);
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1, 'no cropped character at aspect '+aspect);
    }
  }
});
test('comic moves can be triggered without speaking and do not immediately repeat',()=>{
  const engine=Object.assign(Object.create(GamerEngine.prototype),{previousAntic:-1});
  let previous=-1;
  for(let i=0;i<12;i++) {
    engine.handleStreamEvent({id:String(i),source:'simulator',username:'test',action:'chat_command',label:'Komik hareket',timestamp:0});
    assert.notEqual(engine.antic,previous);assert.ok(engine.antic>=0 && engine.antic<4);
    assert.equal(engine.anticAge,0);assert.ok(engine.nextAntic>=16 && engine.nextAntic<=34);previous=engine.antic;
  }
});
