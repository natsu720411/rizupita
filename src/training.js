import {lessons,parseDuel,periodStats} from './training-core.js';
import {localDayKey} from './engagement-core.js';
const get=id=>document.getElementById(id);
function read(key){
  try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:[];}catch{return [];}
}
function track(name,params){
  window.dispatchEvent(new CustomEvent('rizupita:analytics',{detail:{name,params}}));
}
const courseKey='rizupita-course-v1';
const courseProgress=()=>read(courseKey).filter(day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)).slice(0,7);
let completed=courseProgress();
function renderCourse(){
  completed=courseProgress();
  if(!get('lessons'))return;
  get('lessons').replaceChildren(...lessons.map(([mode,bpm,title],index)=>{
    const item=document.createElement('li'),link=document.createElement('a');
    link.href='/games/'+mode+'/?bpm='+bpm+'&lesson='+(index+1);
    link.textContent=title+' · '+bpm+' BPM';
    item.append(link,index<completed.length?' ✓ 達成':index===completed.length?' ← 次の課題':'');
    return item;
  }));
  get('course-status').textContent=completed.length+' / 7日達成';
}
renderCourse();
window.addEventListener('pageshow',renderCourse);
window.addEventListener('storage',event=>{if(event.key===courseKey)renderCourse();});
const query=new URLSearchParams(location.search);
const lesson=Number(query.get('lesson'));
window.addEventListener('rizupita:mode-result',({detail})=>{
  if(!Number.isInteger(lesson)||lesson<1||lesson>7)return;
  completed=courseProgress();
  const [mode,bpm]=lessons[lesson-1];
  const note=get('lesson-note');
  if(!note)return;
  if(lesson!==completed.length+1||completed.includes(localDayKey())){
    note.textContent='練習終了。コースは1日1課題、順番に進みます。';return;
  }
  if(detail.mode!==mode||detail.bpm!==bpm||detail.hits<1){
    note.textContent='指定の '+bpm+' BPMで1拍以上タップして達成しよう。';return;
  }
  completed.push(localDayKey());
  try{localStorage.setItem(courseKey,JSON.stringify(completed));}catch{note.textContent='練習終了。端末に進捗を保存できませんでした。';return;}
  note.textContent=lesson+'日目を達成！';
  track('course_day_complete',{lesson,mode,tempo:bpm});
});
if(get('lesson-note')&&lessons[lesson-1]){
  get('lesson-note').textContent=lesson+'日目の課題：'+lessons[lesson-1][2];
  track('course_day_open',{lesson});
}
function renderPeriod(){
  if(!get('period'))return;
  const days=Number(get('period').value);
  const {current,previous}=periodStats(read('rizupita-results-v1'),days);
  let summary='直近'+days+'日間：'+current.count+'回';
  if(current.count)summary+='・平均 '+current.average+'点';
  if(current.count&&previous.count){
    const delta=current.average-previous.average;
    summary+='（前の'+days+'日間の平均から '+(delta>0?'+':'')+delta+'点）';
  }
  get('period-summary').textContent=summary+'。端末に保存した直近60件の診断が対象です。';
}
renderPeriod();
get('period')?.addEventListener('change',()=>{renderPeriod();track('growth_period_view',{days:Number(get('period').value)});});
const duel=parseDuel(location.search);
let last;
window.addEventListener('rizupita:result',({detail})=>{
  last=detail.result;
  renderPeriod();
  get('duel-url').hidden=true;
  get('duel-result').textContent='';
  if(!duel)return;
  if(last.bpm!==duel.bpm){get('duel-result').textContent='対決は '+duel.bpm+' BPMで診断してください。';return;}
  const delta=last.score-duel.score;
  get('duel-result').textContent='あなた '+last.score+'点 ／ 友だち '+duel.score+'点。'+(delta===0?'引き分け！':Math.abs(delta)+'点差で'+(delta>0?'勝ち！':'負け。もう一度挑戦！'));
  track('duel_complete',{tempo:last.bpm,score:last.score});
});
get('duel-share')?.addEventListener('click',async()=>{
  if(!last)return;
  const url=new URL('/',location.origin);
  url.searchParams.set('duel',last.score);url.searchParams.set('bpm',last.bpm);url.hash='diagnosis';
  const input=get('duel-url');input.value=url.href;input.hidden=false;
  track('duel_link_create',{tempo:last.bpm});
  try{await navigator.clipboard.writeText(url.href);get('duel-result').textContent='対決リンクをコピーしました。';}
  catch{input.focus();input.select();}
});
get('recommend-start')?.addEventListener('click',e=>track('personal_practice_select',{mode:e.currentTarget.dataset.mode}));
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}
