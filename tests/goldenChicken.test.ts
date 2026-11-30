import assert from 'node:assert/strict';
import test from 'node:test';
import { GoldenChickenEvent, CHICKEN_CATCH_POINTS, GOLDEN_EGG_POINTS } from '../src/game/goldenChicken';
import { createGoldenChicken, disposeChickenObject } from '../src/game/chickenModels';
import { HarvestEngine } from '../src/game/HarvestEngine';
import * as THREE from 'three';
import { CrazyTractorEvent } from '../src/game/crazyTractor';

const runner = (id = 1) => ({ id, username: `viewer_${id}`, x: 0, z: 0, score: 0 });

test('waits for players, starts after 45 seconds and refuses overlapping events', () => {
  const event = new GoldenChickenEvent();
  event.step(60, []);
  assert.equal(event.nextIn, 45);
  assert.equal(event.start([]), false);
  const result = event.step(45, [runner()]);
  assert.equal(result.started, true);
  assert.equal(event.remaining, 20);
  assert.equal(event.start([runner()]), false);
});

test('timeout returns to harvest, clears eggs and schedules the next event', () => {
  const event = new GoldenChickenEvent();
  event.start([runner()]);
  event.eggs.push({ id: 1, x: 0, z: 0, life: 7 });
  assert.equal(event.step(20, [runner()]).finished, true);
  assert.equal(event.active, false);
  assert.equal(event.eggs.length, 0);
  assert.equal(event.snapshot().phase, 'escaped');
  assert.equal(event.nextIn, 90);
});

test('only the closest farmer gets an egg, once', () => {
  const event = new GoldenChickenEvent();
  const near = runner(1);
  const far = { ...runner(2), x: 10 };
  event.start([near, far]);
  event.eggs.push({ id: 1, x: 0, z: 0, life: 7 });
  const result = event.step(0.01, [far, near]);
  assert.equal(result.eggAwards.length, 1);
  assert.equal(result.eggAwards[0].runner.id, near.id);
  assert.equal(result.eggAwards[0].points, GOLDEN_EGG_POINTS);
  assert.equal(event.step(0.01, [far, near]).eggAwards.length, 0);
  assert.equal(result.caught, null, 'first four seconds allow the chicken to escape');
});

test('a catch is rewarded once and the crown expires', () => {
  const event = new GoldenChickenEvent();
  const player = runner();
  event.start([player]);
  event.age = 4;
  const result = event.step(0.01, [player]);
  assert.equal(result.caught?.id, player.id);
  assert.equal(event.snapshot().phase, 'caught');
  assert.equal(event.crownRemaining, 60);
  assert.equal(event.step(0.01, [player]).caught, null);
  event.step(60, []);
  assert.equal(event.crownRemaining, 0);
  event.reset();
  assert.equal(event.snapshot().phase, 'waiting');
  assert.equal(event.winner, null);
});

test('engine awards catch points, creates crown, clears visuals and resumes normal play', () => {
  const event = new GoldenChickenEvent();
  const player = { ...runner(), rig: { root: new THREE.Group() } };
  event.start([player]);
  event.age = 4;
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    chickenEvent: event, tractorEvent: new CrazyTractorEvent(), farmers: [player], elapsed: 4,
    totalWheatHarvested: 0, scene: new THREE.Scene(), chickenRig: null,
    chickenCrown: null, chickenCrownOwner: null, eggMeshes: new Map(),
    eggGeometry: new THREE.SphereGeometry(), eggMaterial: new THREE.MeshBasicMaterial(),
    spawnPopup() {}, spawnParticles() {}, emitRoast() {}, emitHudSnapshot() {},
  });
  engine.updateChicken(0.01);
  assert.equal(CHICKEN_CATCH_POINTS, 1000);
  assert.equal(player.score, CHICKEN_CATCH_POINTS);
  assert.equal(engine.totalWheatHarvested, CHICKEN_CATCH_POINTS);
  assert.ok(engine.chickenCrown);
  engine.updateChicken(0.01);
  assert.equal(player.score, CHICKEN_CATCH_POINTS);
  event.reset();
  engine.clearChickenVisuals();
  assert.equal(player.rig.root.children.length, 0);
  assert.equal(engine.eggMeshes.size, 0);
  engine.eggGeometry.dispose();
  engine.eggMaterial.dispose();
});

test('chicken stays within the field and GPU assets can be released', () => {
  const event = new GoldenChickenEvent();
  event.start([runner()]);
  const distant = { ...runner(), x: 100, z: 100 };
  for (let i = 0; i < 399; i++) {
    event.step(0.05, [distant]);
    assert.ok(Math.abs(event.x) <= 18 && Math.abs(event.z) <= 18);
  }
  const rig = createGoldenChicken();
  const scene = new THREE.Scene();
  scene.add(rig.root);
  let disposed = false;
  (rig.wings[0].geometry).addEventListener('dispose', () => { disposed = true; });
  disposeChickenObject(rig.root);
  assert.equal(disposed, true);
  assert.equal(scene.children.length, 0);
});
