import { farmCameraPosition } from '../src/game/farmLayout';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CrazyTractorEvent } from '../src/game/crazyTractor';
import { GoldenChickenEvent } from '../src/game/goldenChicken';
import { HarvestEngine } from '../src/game/HarvestEngine';
import { createCrazyTractor } from '../src/game/tractorModels';
import { disposeChickenObject } from '../src/game/chickenModels';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { FarmEvents } from '../src/components/FarmEvents';

const runner = () => ({ id: 1, username: 'viewer', x: 0, z: 0, score: 500 });

test('tractor waits for players and pauses its countdown during chicken events', () => {
  const event = new CrazyTractorEvent(() => 0);
  event.step(100, []);
  assert.equal(event.nextIn, 90);
  event.step(100, [runner()], false);
  assert.equal(event.nextIn, 90);
  assert.equal(event.step(90, [runner()]).started, true);
  assert.equal(event.remaining, 15);
  assert.equal(event.start([runner()]), false);
});

test('chicken countdown is paused while the tractor runs', () => {
  const event = new GoldenChickenEvent();
  event.step(100, [runner()], false);
  assert.equal(event.active, false);
  assert.equal(event.nextIn, 45);
});

test('tractor hits each player only once and does not alter their score', () => {
  const event = new CrazyTractorEvent(() => 0);
  const player = runner();
  event.start([player]);
  event.age = 5;
  player.x = -24 + 5.01 / 15 * 48;
  player.z = Math.sin(5.01 * 0.85) * 12;
  assert.equal(event.step(0.01, [player]).hits.length, 1);
  assert.equal(event.step(0.01, [player]).hits.length, 0);
  assert.equal(player.score, 500);
});

test('tractor crashes after 15 seconds and resets', () => {
  const event = new CrazyTractorEvent(() => 0);
  event.start([runner()]);
  const result = event.step(15, [runner()]);
  assert.equal(result.finished, true);
  assert.equal(event.snapshot().phase, 'finished');
  assert.equal(event.x, 24);
  assert.equal(event.nextIn, 90);
  event.reset();
  assert.equal(event.snapshot().phase, 'waiting');
});

test('engine deducts 100 points once per collision, lands the player and frees resources', () => {
  const event = new CrazyTractorEvent(() => 0);
  const player = { ...runner(), isBroadcaster: true, tractorTossTimer: 0, chickenDashTimer: 0, rig: { root: new THREE.Group() } };
  event.start([player]);
  event.age = 5;
  player.x = -24 + 5.01 / 15 * 48;
  player.z = Math.sin(5.01 * 0.85) * 12;
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    tractorEvent: event, chickenEvent: new GoldenChickenEvent(), farmers: [player],
    scene: new THREE.Scene(), elapsed: 5, totalWheatHarvested: 0,
    tractorRig: null, tractorSmoke: null, landingHay: [],
    spawnPopup() {}, spawnParticles() {}, emitRoast() {}, emitHudSnapshot() {},
  });
  engine.updateTractor(0.01);
  assert.equal(player.tractorTossTimer, 1.4);
  assert.equal(player.score, 400);
  assert.equal(engine.landingHay.length, 1);
  assert.ok(engine.tractorRig);
  engine.updateFarmers(1.4);
  assert.equal(player.tractorTossTimer, 0);
  assert.equal(player.rig.root.position.y, 0);
  assert.equal(player.rig.root.rotation.z, 0);
  assert.equal(player.score, 400);
  assert.equal(engine.startGoldenChicken(), false);
  engine.clearTractorVisuals();
  assert.equal(engine.scene.children.length, 0);
});

test('HUD has three cards, 1000-point catch reward and no gift prompts', () => {
  const html = renderToStaticMarkup(createElement(FarmEvents, {
    chicken: { phase: 'waiting', seconds: 45, winner: null },
    tractor: { phase: 'waiting', seconds: 90, lastHit: null },
  }));
  assert.match(html, /grid-cols-3/);
  assert.match(html, /Altın Tavuk/);
  assert.match(html, /Deli Traktör/);
  assert.match(html, /1\.000/);
  assert.match(html, /Çarpılma −100/);
  assert.doesNotMatch(html, /250|Hediye|hediye/);
  const rig = createCrazyTractor();
  assert.equal(rig.wheels.length, 4);
  disposeChickenObject(rig.root);
});

test('low scores stop at zero and finishing returns to overview immediately', () => {
  const event = new CrazyTractorEvent(() => 0);
  const player = { ...runner(), score: 50, isBroadcaster: true, tractorTossTimer: 0, chickenDashTimer: 0, rig: { root: new THREE.Group() } };
  event.start([player]);
  event.age = 5;
  player.x = -24 + 5.01 / 15 * 48;
  player.z = Math.sin(5.01 * 0.85) * 12;
  const camera = new THREE.PerspectiveCamera(45, 9 / 16);
  camera.position.set(20, 32, 40);
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    tractorEvent: event, chickenEvent: new GoldenChickenEvent(), farmers: [player],
    scene: new THREE.Scene(), elapsed: 5, totalWheatHarvested: 0,
    tractorRig: null, tractorSmoke: null, landingHay: [],
    camera, currentLookAt: new THREE.Vector3(10, 0, 10),
    focusFarmerId: 1, focusTimer: 3, nextRandomFocusIn: 0,
    spawnPopup() {}, spawnParticles() {}, emitRoast() {}, emitHudSnapshot() {},
  });
  engine.updateTractor(0.01);
  assert.equal(player.score, 0);
  engine.updateTractor(15);
  assert.equal(event.snapshot().phase, 'finished');
  assert.deepEqual(camera.position.toArray(), Object.values(farmCameraPosition(camera.aspect, camera.fov)));
  engine.updateCamera(0.01);
  assert.deepEqual(camera.position.toArray(), Object.values(farmCameraPosition(camera.aspect, camera.fov)), 'finished tractor no longer controls camera');
  engine.clearTractorVisuals();
});

test('tractor never drops items or grants bonus points', () => {
  const event = new CrazyTractorEvent(() => 0);
  const player = runner();
  event.start([player]);
  for (let i = 0; i < 301; i++) {
    const result = event.step(0.05, [player]);
    assert.equal('awards' in result, false);
    assert.equal('sacks' in event, false);
  }
  assert.equal(player.score, 500);
  const html = renderToStaticMarkup(createElement(FarmEvents, {tractor:event.snapshot()}));
  assert.doesNotMatch(html, /çuval|Çuval|topladı/);
});

test('tractor chooses different entry edges and keeps randomized routes within the field', () => {
  for (const random of [() => 0, () => 0.3, () => 0.6, () => 0.99]) {
    const event = new CrazyTractorEvent(random);
    let lastEdge = '';
    for (let run = 0; run < 4; run++) {
      event.start([runner()]);
      const edge = Math.abs(event.x) > 23.9 ? 'x' + Math.sign(event.x) : 'z' + Math.sign(event.z);
      assert.notEqual(edge, lastEdge);
      lastEdge = edge;
      assert.ok(Number.isFinite(event.heading));
      for (let tick = 0; tick < 300; tick++) {
        event.step(0.05, [runner()]);
        assert.ok(Math.abs(event.x) <= 24.001 && Math.abs(event.z) <= 24.001);
      }
      event.step(0.1, [runner()]);
    }
  }
});
