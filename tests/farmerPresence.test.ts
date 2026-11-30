import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HarvestEngine } from '../src/game/HarvestEngine';
test('silent players remain on the farm and keep harvesting beyond three minutes', () => {
  const part = () => new THREE.Group();
  const player = {
    id: 1, username: 'viewer', ownerKey: 'viewer', lastActiveAt: 0, isBroadcaster: false,
    x: 0, z: 0, vx: 0, vz: 0, yaw: 0, score: 25, roseStacks: 0, roseTimer: 0,
    likeStacks: 0, likeTimer: 0, chickenDashTimer: 0, tractorTossTimer: 0,
    badgeDirty: false, badgeRoseDrawn: 0, targetCellIdx: 0, walkPhase: 0, slashPhase: 0,
    rig: { root: part(), boostRing: { visible: false }, leftLeg: part(), rightLeg: part(), leftArm: part(), rightArm: part(), bodyGroup: part() },
  };
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    elapsed: 3600, farmers: [player], inactiveFarmers: new Map(), scene: new THREE.Scene(),
    cells: [{ x: 0, z: 0, gx: 0, ripe: true }], chickenEvent: { active: false }, tractorEvent: { active: false },
    totalWheatHarvested: 0, spawnParticles() {},
  });
  engine.updateFarmers(0.1);
  assert.equal(engine.farmers.length, 1);
  assert.equal(player.score, 26);
  assert.equal(engine.inactiveFarmers.size, 0);
});
