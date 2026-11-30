import { COOP } from '../src/game/farmLayout';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ChickenFlockEvent } from '../src/game/chickenFlock';
import { HarvestEngine } from '../src/game/HarvestEngine';
import { GoldenChickenEvent } from '../src/game/goldenChicken';
import { CrazyTractorEvent } from '../src/game/crazyTractor';
const runner = (id = 1) => ({ id, username: 'viewer' + id, x: 0, z: 0, score: 0 });
test('flock waits for players and other events, then spawns 20 to 25 birds at the house', () => {
  for (const random of [() => 0, () => 0.99]) {
    const event = new ChickenFlockEvent(random);
    assert.equal(event.start([]), false);
    event.step(100, []);
    assert.equal(event.nextIn, 70);
    event.step(100, [runner()], false);
    assert.equal(event.nextIn, 70);
    assert.equal(event.step(70, [runner()]).started, true);
    assert.ok(event.birds.length >= 20 && event.birds.length <= 25);
    assert.ok(event.birds.every(b => Math.abs(b.x - COOP.x) < 1.4 && Math.abs(b.z - (COOP.z + 3.2)) < 0.7));
    assert.equal(event.start([runner()]), false);
    const targets = event.targets(Array.from({length: 10}, (_,i) => runner(i)));
    assert.equal(new Set([...targets.values()].map(b => b.id)).size, 10);
    event.step(1, [runner()]);
    assert.ok(new Set(event.birds.map(b => Math.round(b.x) + ':' + Math.round(b.z))).size > 5);
  }
});
test('birds stay bounded, only nearest runner catches once, and timeout resets the cooldown', () => {
  const event = new ChickenFlockEvent(() => 0.5);
  event.start([runner()]); event.age = 3.1;
  event.birds = [{ id: 1, x: 0, z: 0, heading: 0, turnIn: 1, speed: 7, targetX: 10, targetZ: 10 }];
  const near = runner(), far = { ...runner(2), x: 1 };
  const result = event.step(0, [far,near]);
  assert.equal(result.catches.length, 1); assert.equal(result.catches[0].runner.id, 1);
  assert.equal(result.finished, true); assert.equal(event.nextIn, 120);
  assert.equal(event.step(0, [near]).catches.length, 0);
  event.start([runner()]);
  for (let i=0;i<560;i++) {
    event.step(0.05, [{ ...runner(), x: 100, z: 100 }]);
    assert.ok(event.birds.every(b => Math.abs(b.x) <= 20 && b.z >= Math.min(-20, COOP.z + 2.5) && b.z <= 20));
  }
  event.step(0.1,[runner()]); assert.equal(event.active,false);
  event.reset(); assert.equal(event.birds.length,0); assert.equal(event.nextIn,70);
});
test('engine awards exactly 50 per bird, cleans models and prevents overlapping actions', () => {
  const event = new ChickenFlockEvent(() => 0.5), player = runner();
  event.start([player]); event.age = 3.1;
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    flockEvent:event, flockRigs:new Map(), farmers:[player], scene:new THREE.Scene(),
    chickenEvent:new GoldenChickenEvent(), tractorEvent:new CrazyTractorEvent(), totalWheatHarvested:0,
    spawnPopup() {}, spawnParticles() {}, emitRoast() {}, emitHudSnapshot() {},
  });
  engine.updateFlock(0); assert.equal(engine.flockRigs.size,23);
  assert.equal(engine.startGoldenChicken(),false); assert.equal(engine.startCrazyTractor(),false);
  event.birds[0].x = 0; event.birds[0].z = 0;
  engine.updateFlock(0); assert.equal(player.score,50); assert.equal(engine.totalWheatHarvested,50);
  assert.equal(engine.flockRigs.size,22);
  engine.updateFlock(0); assert.equal(player.score,50);
  engine.clearFlockVisuals(); assert.equal(engine.scene.children.length,0);
});

test('birds fan out immediately and keep separate destinations even with identical random values', () => {
  const event = new ChickenFlockEvent(() => 0.5);
  const player = { ...runner(), x: 100, z: 100 };
  event.start([player]);
  const first = event.birds[0], last = event.birds[event.birds.length - 1];
  const firstX = first.x, lastX = last.x;
  for (let i=0;i<20;i++) event.step(0.05,[player]);
  assert.ok(first.x < firstX - 2, 'leftmost chicken runs left');
  assert.ok(last.x > lastX + 4, 'rightmost chicken runs right');
  assert.ok(last.heading - first.heading > 1.8, 'departure headings span over 100 degrees');
  for (let i=0;i<60;i++) event.step(0.05,[player]);
  assert.ok(new Set(event.birds.map(b => b.targetX + ':' + b.targetZ)).size >= 10);
  assert.ok(Math.max(...event.birds.map(b => b.x)) - Math.min(...event.birds.map(b => b.x)) > 20);
});

test('escape burst outruns farmers and protects chickens during the first three seconds', () => {
  const event = new ChickenFlockEvent(() => 0.5);
  const player = runner(); event.start([player]);
  const bird = event.birds[Math.floor(event.birds.length / 2)];
  const initial = { x: bird.x, z: bird.z };
  for(let i=0;i<10;i++) event.step(0.05,[{ ...player, x:100, z:100 }]);
  assert.ok(Math.hypot(bird.x-initial.x,bird.z-initial.z) > 9, 'burst covers over nine metres in half a second');
  const count = event.birds.length;
  for(let i=0;i<49;i++) {
    const campers = event.birds.map((b,id) => ({ ...runner(id), x:b.x, z:b.z }));
    assert.equal(event.step(0.05,campers).catches.length,0);
  }
  assert.equal(event.birds.length,count);
  event.age=3.1;
  const camper={ ...player,x:bird.x,z:bird.z };
  assert.ok(event.step(0,[camper]).catches.some(c=>c.bird.id===bird.id));
});

test('birds return from the distant coop and turn inward at every arena corner', () => {
  const event = new ChickenFlockEvent(() => 0.5);
  const spectator = { ...runner(), x: 100, z: 100 };
  event.start([spectator]);
  for (let i = 0; i < 160; i++) event.step(0.05, [spectator]);
  assert.ok(event.birds.every(b => Math.abs(b.x) <= 20 && Math.abs(b.z) <= 20));
  for (const x of [-20, 20]) for (const z of [-20, 20]) {
    event.age = 5;
    event.birds = [{ id: 0, x, z, heading: 0, turnIn: 1, speed: 8, targetX: x, targetZ: z }];
    event.step(0.1, [{ ...runner(), x: x * 0.85, z: z * 0.85 }]);
    assert.ok(Math.abs(event.birds[0].x) < 20);
    assert.ok(Math.abs(event.birds[0].z) < 20);
  }
});
