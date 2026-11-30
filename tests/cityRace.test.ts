import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_NAMES, parseCity, normalizePlace } from '../src/game/cities';
import { CityRace } from '../src/game/cityRace';
import type { StreamEventPayload } from '../src/types/game';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { CityHud } from '../src/components/CityHud';

function chat(text: string, username = 'Onur'): StreamEventPayload {
  return { id: text, source: 'tiktok', username, action: 'chat_command', label: text, detail: text, timestamp: 0 };
}

test('all 81 names and plate codes match; invalid codes and unrelated comments are rejected', () => {
  assert.equal(CITY_NAMES.length, 81);
  CITY_NAMES.forEach((name, i) => {
    assert.equal(parseCity(name)?.code, i + 1);
    assert.equal(parseCity(String(i + 1).padStart(2, '0'))?.code, i + 1);
    assert.equal(parseCity(normalizePlace(name))?.code, i + 1);
  });
  for (const text of ['0', '00', '82', '999', 'merhaba', '!48', '48<script>']) assert.equal(parseCity(text), null, text);
  assert.equal(parseCity('İSTANBUL')?.code, 34);
  assert.equal(parseCity('48 Bodrum')?.district, 'Bodrum');
});

test('comments join once; repeated comments cannot manufacture points', () => {
  const race = new CityRace();
  race.handle(chat('48 Bodrum'));
  race.handle(chat('48', 'ONUR'));
  assert.equal(race.players.size, 1);
  assert.equal(race.snapshot().cities[0].score, 0);
  race.step(1);
  race.handle(chat('48'));
  assert.equal(race.snapshot().cities[0].score, 1);
  race.handle(chat('34'));
  assert.equal(race.players.get('onur')?.city, 48, 'team cannot change mid-round');
});

test('likes belong to the sender, boost is capped and expires after ten seconds', () => {
  const race = new CityRace();
  race.handle(chat('48'));
  race.handle(chat('34', 'Ayşe'));
  race.handle({ ...chat('like'), action: 'like_wave', amount: 10000 });
  assert.equal(race.players.get('onur')?.boost, 3);
  for (let i = 0; i < 10; i++) race.step(1);
  assert.equal(race.players.get('onur')?.score, 30);
  assert.equal(race.players.get('ayse')?.score, 10);
  race.step(1);
  assert.equal(race.players.get('onur')?.score, 31);
  assert.equal(race.players.get('onur')?.boost, 1);
});

test('district contributions aggregate with normalized names and only under their city', () => {
  const race = new CityRace();
  race.handle(chat('48 Bodrum'));
  race.handle(chat('48 bodrum', 'Ali'));
  race.handle(chat('34 Bodrum', 'Veli'));
  race.step(1);
  assert.equal(race.snapshot().districts.length, 1);
  assert.equal(race.snapshot().districts[0].score, 2);
  assert.equal(race.snapshot().leader, 48);
});

test('gifts and likes before selecting a city do not enroll players', () => {
  const race = new CityRace();
  assert.equal(race.handle({ ...chat('like'), action: 'like_wave' }), false);
  assert.equal(race.handle({ ...chat('Rose'), action: 'troll_army', giftName: 'Rose' }), false);
  assert.equal(race.players.size, 0);
});

test('players keep contributing beyond 90 seconds without additional comments', () => {
  const race = new CityRace();
  for (let i = 0; i < 12; i++) race.handle(chat('48', `viewer_${i}`));
  for (let i = 0; i < 120; i++) race.step(1);
  assert.equal(race.players.size, 12);
  for (const player of race.players.values()) assert.equal(player.score, 120);
  assert.equal(race.snapshot().cities[0].score, 1440);
  race.step(1);
  assert.equal(race.snapshot().cities[0].score, 1452);
});

test('round finishes, freezes points for the result screen, retains daily scores and permits new teams', () => {
  const race = new CityRace();
  assert.equal(race.remaining, 600);
  race.handle(chat('48'));
  race.step(300);
  assert.equal(race.snapshot().phase, 'playing');
  for (let i = 0; i < 300; i++) race.step(1);
  assert.equal(race.snapshot().phase, 'result');
  assert.equal(race.snapshot().winner, 'Muğla');
  const dailyScore = race.daily.get(48);
  race.step(4);
  assert.equal(race.daily.get(48), dailyScore);
  race.step(4);
  assert.equal(race.round, 2);
  assert.equal(race.remaining, 600);
  assert.equal(race.players.size, 0);
  race.handle(chat('34'));
  assert.equal(race.players.get('onur')?.city, 34);
  assert.equal(race.daily.get(48), dailyScore);
});

test('city HUD renders Turkish names safely and prompts for a simple city comment', () => {
  const race = new CityRace();
  race.handle(chat('48 Bodrum', '<script>'));
  const html = renderToStaticMarkup(createElement(CityHud, {
    hud: race.snapshot(), connection: { state: 'disconnected', username: '', viewerCount: 0 },
    music: { hasSource: false, sourceUrl: '', title: '', isPlaying: false, isBuffering: false, needsInteraction: false, volume: 50, loop: false, currentTime: 0, duration: 0, error: null },
    sfxVolume: 60, sfxMuted: false, onSetSfxVolume() {}, onToggleSfxMute() {}, onLoadMusic() { return true; }, onToggleMusicPlay() {},
  }));
  assert.match(html, /Memleket Meydanı/);
  assert.match(html, /Plakanı yaz/);
  assert.match(html, /Muğla/);
  assert.doesNotMatch(html, /İlçe|ilçeleri|Bodrum/);
  assert.doesNotMatch(html, /<script>/);
});

