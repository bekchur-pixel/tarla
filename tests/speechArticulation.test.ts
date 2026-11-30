import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechArticulation, mouthShapeFor } from '../src/game/speechArticulation';
test('Turkish vowels, closed consonants and pauses use distinct articulations',()=>{
  assert.ok(mouthShapeFor('a').jaw>mouthShapeFor('i').jaw);
  assert.equal(mouthShapeFor('ü').round,1);
  assert.equal(mouthShapeFor('e').wide,1);
  for(const c of ['m','b','p'])assert.equal(mouthShapeFor(c).closed,1);
  assert.equal(mouthShapeFor('.').jaw,0);
});
test('articulation follows the text, corrects timing at word boundaries and stops in silence',()=>{
  const speech=new SpeechArticulation();speech.start('aaa uuu mmm',10);
  assert.ok(speech.sample(10).jaw>0.8);
  speech.boundary(4,12);assert.equal(speech.sample(12).round,1);
  speech.boundary(8,13);assert.equal(speech.sample(13).closed,1);
  assert.equal(speech.sample(50).jaw,0);
  speech.stop();assert.equal(speech.sample(13).closed,0);
});
