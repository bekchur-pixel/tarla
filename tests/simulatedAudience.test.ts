import test from 'node:test';
import assert from 'node:assert/strict';
import { SimulatedAudience } from '../src/game/simulatedAudience';

test('simulator mixes newcomers and returning identities',()=>{
  let roll=0.8;
  const audience=new SimulatedAudience(()=>roll);
  const first=audience.next();
  const second=audience.next();
  assert.notEqual(first,second);
  roll=0;
  assert.equal(audience.next(),first);
  audience.remember('custom.viewer');
  // Even after exhausting new names, existing viewers remain available.
  roll=0.99;
  for(let i=0;i<50;i++)assert.ok(audience.next());
});
