import test from 'node:test';
import assert from 'node:assert/strict';
import {tempoChart,adaptiveBpm,parseDuel,periodStats,lessons} from '../src/training-core.js';
import {specs} from '../src/game-catalog.js';
test('variable tempo uses the preceding interval across all four sections',()=>{
  const chart=tempoChart(1,100);
  assert.deepEqual(chart.filter((_,i)=>i%4===0).map(t=>t.bpm),[100,120,85,100]);
  for(let i=1;i<16;i++)assert.equal(chart[i].time,chart[i-1].time+chart[i-1].interval);
});
test('adaptive tempo respects skill thresholds and the selectable range',()=>{
  for(const [bpm,score,next] of [[177,90,180],[65,59,60],[110,85,120],[110,84,110],[110,60,110]])assert.equal(adaptiveBpm(bpm,score),next);
});
test('duel links require both a bounded score and a playable BPM',()=>{
  assert.deepEqual(parseDuel('?duel=0&bpm=80'),{score:0,bpm:80});
  for(const search of ['?bpm=80','?duel=&bpm=80','?duel=101&bpm=80','?duel=5&bpm=1'])assert.equal(parseDuel(search),null);
});
test('weekly and monthly periods include full local days and handle empty periods',()=>{
  const now=new Date(2026,11,5,12),day=d=>new Date(2026,11,d).getTime();
  const history=[{time:day(-1),score:40},{time:day(-2),score:60},{time:day(5),score:80},{time:day(6),score:0}];
  assert.deepEqual(periodStats(history,7,now),{current:{count:2,average:60},previous:{count:1,average:60}});
  assert.equal(periodStats(history,30,now).current.count,3);
  assert.equal(periodStats([],7,now).current.average,null);
});
test('seven lessons use distinct playable modes and valid tempos',()=>{
  assert.equal(new Set(lessons.map(([mode])=>mode)).size,7);
  for(const [mode,bpm] of lessons)assert.ok(specs[mode]&&bpm>=60&&bpm<=180);
});
