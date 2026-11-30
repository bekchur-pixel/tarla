import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseCharacterVoice } from '../src/game/characterVoice';
const voice=(name:string,lang='tr-TR')=>({name,lang,voiceURI:name});
test('V2 prefers female Turkish voices and preserves an explicit voice choice',()=>{
  const tolga=voice('Microsoft Tolga'),google=voice('Google Türkçe'),emel=voice('Microsoft Emel Online'),zira=voice('Microsoft Zira','en-US');
  assert.equal(chooseCharacterVoice([tolga,google,emel,zira],true),emel);
  assert.equal(chooseCharacterVoice([tolga,google],true),google);
  assert.equal(chooseCharacterVoice([tolga,google],false),tolga);
  assert.equal(chooseCharacterVoice([tolga,emel],true,tolga.voiceURI),tolga);
  assert.equal(chooseCharacterVoice([zira],true),undefined);
});
