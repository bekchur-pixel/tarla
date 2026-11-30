import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { FIELD_BOUNDS, FIELD_HALF, FARM_CAMERA_TARGET_Z, COOP, farmCameraPosition } from '../src/game/farmLayout';
test('central play area remains visible with the closer portrait, combined and wide camera', () => {
  for (const aspect of [0.45, 0.5625, 0.83, 1, 1.28, 16 / 9, 2.4]) {
    const camera = new THREE.PerspectiveCamera(50, aspect, 0.5, 500);
    const p = farmCameraPosition(aspect);
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(0, 0, FARM_CAMERA_TARGET_Z);
    camera.updateMatrixWorld(true);
    for (const x of [-FIELD_HALF * 0.75, FIELD_HALF * 0.75]) for (const z of [-FIELD_HALF * 0.75, FIELD_HALF * 0.75]) for (const y of [0, 3, 7]) {
      const projected = new THREE.Vector3(x, y, z).project(camera);
      assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1, 'safe frame at aspect ' + aspect);
      assert.ok(projected.z > -1 && projected.z < 1);
    }
  }
});
test('coop sits on the left meadow completely outside the playable field', () => {
  assert.ok(COOP.x < 0);
  assert.ok(COOP.z + COOP.radius < FIELD_BOUNDS.back);
});
