import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HarvestEngine } from '../src/game/HarvestEngine';
import { farmCameraPosition, FARM_CAMERA_TARGET_Z } from '../src/game/farmLayout';
function setup() {
  const camera = new THREE.PerspectiveCamera(50, 0.8, 0.5, 260);
  const p = farmCameraPosition(camera.aspect);
  camera.position.set(p.x, p.y, p.z);
  return Object.assign(Object.create(HarvestEngine.prototype), {
    camera, scene: new THREE.Scene(), currentLookAt: new THREE.Vector3(0, 0, FARM_CAMERA_TARGET_Z),
    farmers: [{ id: 1, x: 4, z: 3 }, { id: 2, x: -6, z: -4 }],
    focusFarmerId: null, lastFocusedId: null, focusTimer: 0, nextRandomFocusIn: 7,
    chickenEvent: { active: false }, tractorEvent: { active: false }, flockEvent: { active: false },
  });
}
test('joining or gift focus follows the player, expires and returns to the overview', () => {
  const engine = setup();
  const overview = engine.camera.position.clone();
  engine.focusFarmerId = 1; engine.focusTimer = 3;
  for (let i = 0; i < 20; i++) engine.updateCamera(0.1);
  assert.ok(engine.currentLookAt.distanceTo(new THREE.Vector3(4, 1.1, 3)) < 0.01);
  assert.ok(engine.camera.position.distanceTo(engine.currentLookAt) < 21);
  for (let i = 0; i < 35; i++) engine.updateCamera(0.1);
  assert.equal(engine.focusFarmerId, null);
  assert.ok(engine.camera.position.distanceTo(overview) < 0.01);
});
test('idle camera chooses another player while farm events cancel close-ups', () => {
  const engine = setup(); engine.lastFocusedId = 1; engine.nextRandomFocusIn = 0;
  engine.updateCamera(0.1);
  assert.equal(engine.focusFarmerId, 2);
  engine.tractorEvent.active = true;
  engine.updateCamera(0.1);
  assert.equal(engine.focusFarmerId, null);
  assert.equal(engine.nextRandomFocusIn, 7);
  engine.tractorEvent.active = false;
  engine.farmers = [];
  for (let i = 0; i < 100; i++) engine.updateCamera(0.1);
  assert.equal(engine.focusFarmerId, null);
});
