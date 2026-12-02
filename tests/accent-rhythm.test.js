import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCENT_CHART,buildAccentTargets} from '../src/accent-rhythm.js';
import {scoreBeats,scoringWindowSeconds} from '../src/rhythm-core.js';

test('accent targets match the eight marked beats in the four-bar chart',()=>{
  const start=5;
  const interval=0.5;
  const targets=buildAccentTargets(start,interval);
  assert.deepEqual(targets.map(target=>target.index),[1,3,5,8,10,11,13,16]);
  assert.deepEqual(targets.map(target=>target.time),[5,6,7,8.5,9.5,10,11,12.5]);
  assert.ok(targets.every(target=>target.hit===null));
  assert.ok(ACCENT_CHART.every(bar=>bar.length===4&&bar.filter(Boolean).length===2));
});

test('quiet beats remain outside the hit window at all supported tempos',()=>{
  for(const bpm of [60,110,180]){
    const interval=60/bpm;
    const targets=buildAccentTargets(0,interval);
    for(const [beat,accent] of ACCENT_CHART.flat().entries()){
      if(!accent)assert.ok(targets.every(target=>Math.abs(beat*interval-target.time)>scoringWindowSeconds(interval)));
    }
    assert.equal(scoreBeats(targets.map(()=>0),bpm,1,4).score,96);
  }
});
