import {validBpm} from './upgrade-core.js';

export function tempoChart(start,bpm){
  let time=start;
  return Array.from({length:16},(_,i)=>{
    const factor=[1,1.2,.85,1][Math.floor(i/4)];
    const speed=Math.max(50,Math.min(216,Math.round(bpm*factor)));
    const interval=60/speed;
    const target={time,interval,bpm:speed,index:i+1,hit:null};
    time+=interval;
    return target;
  });
}
export function adaptiveBpm(bpm,score){
  return Math.max(60,Math.min(180,bpm+(score>=85?10:score<60?-10:0)));
}
export function parseDuel(search){
  const params=new URLSearchParams(search);
  const raw=params.get('duel'),bpm=validBpm(params.get('bpm'));
  if(!/^(?:0|[1-9]\d?|100)$/.test(raw??'')||bpm===null)return null;
  return {score:Number(raw),bpm};
}
export function periodStats(records,days,now=new Date()){
  const boundary=offset=>new Date(now.getFullYear(),now.getMonth(),now.getDate()+1-offset).getTime();
  const from=boundary(days),previousFrom=boundary(2*days);
  const valid=records.filter(r=>r&&Number.isFinite(r.score)&&r.time<=now.getTime());
  const summarize=rows=>({
    count:rows.length,
    average:rows.length?Math.round(rows.reduce((sum,r)=>sum+r.score,0)/rows.length):null
  });
  return {current:summarize(valid.filter(r=>r.time>=from)),previous:summarize(valid.filter(r=>r.time>=previousFrom&&r.time<from))};
}
export const lessons=[
  ['practice',80,'音と同時に拍を刻む'],['alternate',80,'左右のステップをそろえる'],
  ['silence',80,'音が消えても拍を保つ'],['offbeat',90,'音と音の間をとる'],
  ['accent',100,'強い拍を聴き分ける'],['switchbeat',90,'表拍と裏拍を切り替える'],
  ['tempo',100,'テンポの変化に合わせる']
];
