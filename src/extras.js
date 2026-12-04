
import './extras.css';
import {scoreBeats,scoringWindowSeconds,normalizeInputTimeStamp} from './rhythm-core.js';
import {createInstantMeter} from './timing-meter.js';
import {validBpm} from './upgrade-core.js';
import {ACCENT_CHART,buildAccentTargets} from './accent-rhythm.js';

const byId=(id)=>document.getElementById(id);
const latencyKey='rizupita-latency-ms';
function latencyValue() {
  try {
    const raw=Number(localStorage.getItem(latencyKey) || 0);
    return Number.isFinite(raw) ? Math.max(-150,Math.min(150,raw)) : 0;
  } catch { return 0; }
}
window.rizupitaGetLatencyMs=latencyValue;
const latencySlider=byId('latency-slider');
if(latencySlider) {
  latencySlider.value=String(latencyValue());
  const writeLatency=()=>{
    const value=Number(latencySlider.value);
    byId('latency-value').textContent=(value>0?'+':'')+value+' ms';
    try {localStorage.setItem(latencyKey,String(value));} catch {}
  };
  byId('latency-value').textContent=(latencyValue()>0?'+':'')+latencyValue()+' ms';
  latencySlider.addEventListener('input',writeLatency);
}

import {specs} from './game-catalog.js';
import {tempoChart,adaptiveBpm} from './training-core.js';
const modeButtons=[...document.querySelectorAll('[data-mode]')];
const modeTap=byId('mode-pad'),modeStart=byId('mode-start'),modeStop=byId('mode-stop');
const modeTempo=byId('mode-bpm');
const modePlayer=byId('mode-player');
const modeMeter=createInstantMeter('mode-meter');
const liveModeMeter=byId('mode-meter');
const modeAverage=createInstantMeter('mode-average-meter');
const modeSummary=byId('mode-summary');
const accentCues=byId('accent-cues');
const sidePads=[...document.querySelectorAll('[data-side]')];
let latestModeResult=null;
function renderAccentCues(bar,activeBeat=-1){
  ACCENT_CHART[bar].forEach((accent,i)=>{
    const cue=accentCues.children[i];
    cue.classList.toggle('is-accent',accent);
    cue.classList.toggle('is-current',i===activeBeat);
    cue.querySelector('strong').textContent=accent?'タップ':'休み';
  });
}
function prepareModeView(playing=false){
  modeSummary.hidden=true;
  liveModeMeter.hidden=!playing;
  modeTap.hidden=!playing||mode==='alternate';
  byId('side-pads').hidden=!playing||mode!=='alternate';
  sidePads.forEach(pad=>pad.disabled=true);
  accentCues.hidden=mode!=='accent';
  if(mode==='accent')renderAccentCues(0);
}
function updateModeBest() {
  const label=byId('mode-best');
  if(mode==='practice'){label.textContent='練習モード：自分のペースで上達しよう';return;}
  try{
    const raw=localStorage.getItem('rizupita-mode-best-'+mode+'-'+modeTempo.value);
    const best=raw===null?null:Number(raw);
    label.textContent=best!==null&&Number.isFinite(best)?'自己ベスト：'+best+'点':'このゲームの最初の記録を作ろう！';
  }catch{label.textContent='ベストスコアを表示できません';}
}
modeTempo.addEventListener('change',()=>{updateModeBest();modeMeter.reset(Number(modeTempo.value));});
function setModeTempo(value){
  const bpm=validBpm(value);if(bpm===null){byId('mode-custom-feedback').textContent='60〜180の整数を入力してください';return false;}
  if(state||modeStart.disabled){byId('mode-custom-feedback').textContent='プレイが終わってから変更してください';return false;}
  let option=[...modeTempo.options].find(o=>Number(o.value)===bpm);
  if(!option){
    option=document.createElement('option');option.value=String(bpm);option.textContent=bpm+' BPM（自由）';
    const former=modeTempo.querySelector('[data-custom-bpm-option]');
    if(former)former.remove();
    option.setAttribute('data-custom-bpm-option','true');modeTempo.append(option);
  }
  modeTempo.value=String(bpm);byId('mode-custom-bpm').value=String(bpm);
  byId('mode-custom-feedback').textContent=bpm+' BPM に設定しました ✓';
  updateModeBest();modeMeter.reset(bpm);return true;
}
byId('mode-custom-apply').addEventListener('click',()=>setModeTempo(byId('mode-custom-bpm').value));
byId('mode-custom-bpm').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();setModeTempo(event.target.value);}});


let mode='practice',state=null,context=null,rafId=0,token=0;
const COUNT_IN=4;
function announce(message){
  const status=byId('mode-status');
  if(status.textContent!==message)status.textContent=message;
}
function setModeButtons(disabled){modeButtons.forEach(el=>el.disabled=disabled);modeTempo.disabled=disabled;}
function stopMode(quiet=false){
  token++;
  if(rafId){cancelAnimationFrame(rafId);rafId=0;}
  if(state?.nodes){state.nodes.forEach(node=>{try{node.stop();}catch{}});}
  byId('side-pads').hidden=true;
  state=null;modeTap.disabled=true;modeTap.classList.remove('is-hit');
  if(document.body.dataset.playFocus==='mode')delete document.body.dataset.playFocus;
  modeStart.hidden=false;modeStart.disabled=false;modeStop.hidden=true;
  byId('mode-share').hidden=true;
  setModeButtons(false);
  if(!quiet){
    announce('モードを選んでスタート！');
    byId('mode-progress').textContent=specs[mode].help;
    prepareModeView();
  }
  modeMeter.reset(Number(modeTempo.value));
}
function selectMode(next){
  if(!Object.hasOwn(specs,next)||state||modeStart.disabled)return false;
  mode=next;
  modeButtons.forEach(button=>{
    const selected=button.dataset.mode===mode;
    button.classList.toggle('is-chosen',selected);
    button.setAttribute('aria-pressed',String(selected));
  });
  byId('mode-title').textContent=specs[mode].title;
  byId('mode-description').textContent=specs[mode].desc;
  byId('mode-result').textContent='';
  byId('mode-share').hidden=true;
  latestModeResult=null;
  modeStart.textContent='ゲームスタート';
  byId('mode-progress').textContent=specs[mode].help;
  prepareModeView();
  announce('モードを選んでスタート！');
  updateModeBest();
  modeMeter.reset(Number(modeTempo.value));
  return true;
}
modeButtons.forEach(button=>button.addEventListener('click',()=>{
  if(!selectMode(button.dataset.mode)||!window.matchMedia('(max-width: 700px)').matches)return;
  modeStart.focus({preventScroll:true});
  modePlayer.scrollIntoView({block:'start'});
}));
window.addEventListener('rizupita:recommend-mode',event=>{
  const info=event.detail;
  if(!info||!selectMode(info.mode))return;
  if(validBpm(info.bpm)!==null)setModeTempo(info.bpm);
});
function playTone(ctx,at,pitch,volume,nodes,duration=.075){
  const osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sine';
  osc.frequency.setValueAtTime(pitch,at);
  osc.frequency.exponentialRampToValueAtTime(pitch*.68,at+duration);
  gain.gain.setValueAtTime(.0001,at);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0001,volume*(window.rizupitaGetVolume?.()??.7)),at+.003);
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
  osc.connect(gain);gain.connect(ctx.destination);
  osc.start(at);osc.stop(at+duration+.02);
  nodes.push(osc);
}
function getEventTime(event,ctx) {
  const stamp=typeof ctx.getOutputTimestamp==='function'?ctx.getOutputTimestamp():null;
  let value;
  const eventTime=normalizeInputTimeStamp(event.timeStamp,performance.now(),performance.timeOrigin);
  if(stamp && stamp.performanceTime>0 && stamp.contextTime>0) value=stamp.contextTime+(eventTime-stamp.performanceTime)/1000;
  else value=ctx.currentTime+(eventTime-performance.now())/1000;
  return value-latencyValue()/1000;
}
function patternOfEight() {
  const out=[true,true,true,false,false,false,false,false];
  for(let i=out.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[out[i],out[k]]=[out[k],out[i]];}
  return out;
}
async function beginMode(){
  const focusPadOnReady=document.activeElement===modeStart;
  stopMode(true);
  window.dispatchEvent(new CustomEvent('rizupita:begin',{detail:{source:'mode'}}));
  const localToken=token;
  const currentMode=mode;
  const bpm=Number(modeTempo.value);
  modeStart.disabled=true;
  setModeButtons(true);
  prepareModeView(true);
  latestModeResult=null;
  byId('mode-result').textContent='';
  announce('音を準備中…');
  const nodes=[];
  try{
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)throw Error('このブラウザは音の再生に対応していません。');
    if(!context||context.state==='closed')context=new Context();
    await context.resume();
    if(localToken!==token)return;
    if(document.hidden){stopMode();announce('画面を切り替えたため中止しました。');return;}
    const interval=60/bpm,at=context.currentTime+.3;
    const start=at+COUNT_IN*interval;
    for(let i=0;i<COUNT_IN;i++)playTone(context,at+i*interval,i===0?1200:900,.18,nodes);
    let targets=[];
    let end;
    if(currentMode==='memory'){
      const pattern=patternOfEight();
      for(let i=0;i<8;i++){
        if(pattern[i])playTone(context,start+i*interval,960,.19,nodes);
        else playTone(context,start+i*interval,430,.045,nodes);
        playTone(context,start+(8+i)*interval,430,.065,nodes,.05);
        if(pattern[i])targets.push({time:start+(8+i)*interval,hit:null,index:i+1});
      }
      end=start+16*interval+.18;
    }else if(currentMode==='tempo'){
      targets=tempoChart(start,bpm);
      for(const target of targets)playTone(context,target.time,target.index%4===1?940:650,.16,nodes);
      end=targets.at(-1).time+targets.at(-1).interval;
    }else if(currentMode==='accent'){
      const beats=ACCENT_CHART.flat();
      beats.forEach((accent,i)=>{
        playTone(context,start+i*interval,accent ? 1120 : 440,accent ? .2 : .065,nodes,accent ? .095 : .05);
      });
      targets=buildAccentTargets(start,interval);
      end=start+beats.length*interval+.18;
    }else{
      const length=currentMode==='practice'?24:16;
      for(let i=0;i<length;i++){
        if(currentMode!=='silence'||i<8)playTone(context,start+i*interval,i%4===0?900:650,.16,nodes);
        targets.push({time:start+(i+(currentMode==='offbeat'?.5:currentMode==='switchbeat'&&i%2===1?.5:0))*interval,hit:null,index:i+1});
      }
      end=start+length*interval+.18;
    }
    state={mode:currentMode,ctx:context,start,interval,bpm,targets,nodes,extra:0,end,focusPadOnReady,lastProgress:''};
    document.body.dataset.playFocus='mode';document.body.classList.remove('focus-paused');
    modePlayer.scrollIntoView({behavior:'instant',block:'start'});
    modeStart.hidden=true;modeStop.hidden=false;
    modeTap.disabled=true;
    announce('最初の4拍を聴いてテンポをつかもう。');
    byId('mode-progress').textContent='カウント中…';
    rafId=requestAnimationFrame(frame);
    window.dispatchEvent(new CustomEvent('rizupita:analytics',{detail:{name:'mode_start',params:{mode:currentMode,tempo:bpm}}}));
  }catch(error){
    if(localToken!==token)return;
    if(!state)nodes.forEach(node=>{try{node.stop();}catch{}});
    stopMode();
    announce(error?.message||'音を開始できませんでした。');
  }
}
function frame(){
  if(!state)return;
  const t=state.ctx.currentTime;
  if(t>=state.end){finishMode();return;}
  const allowedAt=state.start + (state.mode==='memory'?8*state.interval:state.mode==='offbeat'?state.interval/2:0) - scoringWindowSeconds(state.interval);
  if(t>=allowedAt&&modeTap.disabled){
    modeTap.disabled=false;
    sidePads.forEach(pad=>pad.disabled=false);
    if(state.focusPadOnReady&&document.activeElement===document.body){
      (state.mode==='alternate'?sidePads[0]:modeTap).focus({preventScroll:true});
    }
  }
  let label='';
  if(t<state.start){
    label='あと '+Math.max(1,Math.ceil((state.start-t)/state.interval))+' 拍でスタート';
  }else if(state.mode==='memory'){
    const i=Math.min(16,Math.floor((t-state.start)/state.interval)+1);
    label=i<=8?'お手本 '+i+' / 8 拍': 'あなたの番 '+(i-8)+' / 8 拍';
    if(i>8)announce('お手本と同じ場所だけをタップ！');
    else announce('まずはリズムを覚えよう。まだタップしないでね。');
  }else if(state.mode==='tempo'){
    const beat=state.targets.findLast(target=>target.time<=t);
    label=beat.index+' / 16 拍 · '+beat.bpm+' BPM';
  }else if(state.mode==='accent'){
    const beatsPerBar=ACCENT_CHART[0].length;
    const beat=Math.min(ACCENT_CHART.length*beatsPerBar-1,Math.floor((t-state.start)/state.interval));
    const bar=Math.floor(beat/beatsPerBar);
    label='小節 '+(bar+1)+' / '+ACCENT_CHART.length+' · '+(beat%beatsPerBar+1)+' 拍目';
    if(label!==state.lastProgress)renderAccentCues(bar,beat%beatsPerBar);
    announce('強い音だけをタップ！');
  }else{
    const length=state.mode==='practice'?24:16;
    const i=Math.min(length,Math.floor((t-state.start)/state.interval)+1);
    label=i+' / '+length+' 拍';
    if(state.mode==='alternate')announce(i%2?'左（F）':'右（J）');
    else if(state.mode==='silence'&&i>8)announce('ここから無音！テンポをキープしよう。');
    else if(state.mode==='offbeat')announce('音と音の中間を狙おう！');
    else if(state.mode==='switchbeat')announce(i%2===1?'表拍：音と同時に！':'裏拍：音と音の間を狙おう！');
    else announce('音のタイミングに合わせてタップ！');
  }
  if(label!==state.lastProgress){state.lastProgress=label;byId('mode-progress').textContent=label;}
  rafId=requestAnimationFrame(frame);
}
function tapMode(event,side){
  if(!state||modeTap.disabled||(state.mode==='alternate'&&!side))return;
  const time=getEventTime(event,state.ctx);
  if(time<state.start-.25 || time>state.end) return;
  if(state.mode==='memory'&&time<state.start+8*state.interval){return;}

  let best=null,diff=Infinity;
  for(const target of state.targets){
    if(target.hit!==null)continue;
    const delta=time-target.time;
    if(Math.abs(delta)<Math.abs(diff)){diff=delta;best=target;}
  }
  const windowSec=scoringWindowSeconds(best?.interval??state.interval);
  if(!best||Math.abs(diff)>windowSec){
    state.extra++;
    const closest=state.targets.reduce((a,b)=>Math.abs(time-a.time)<=Math.abs(time-b.time)?a:b);
    const offsetMs=(time-closest.time)*1000;
    const duplicate=closest.hit!==null && Math.abs(offsetMs)<=windowSec*1000;
    modeMeter.update(offsetMs,state.bpm,{miss:!duplicate,duplicate});
    byId('mode-result').textContent=duplicate?'同じ拍を2回タップしました':'判定範囲外。音をよく聴いて再挑戦！';
    return;
  }
  if(state.mode==='alternate'&&side!==(best.index%2?'left':'right')){
    state.extra++;
    byId('mode-result').textContent=best.index%2?'この拍は左です':'この拍は右です';
    return;
  }
  best.hit=diff*1000;
  modeMeter.update(best.hit,best.bpm??state.bpm);
  window.rizupitaTapFeedback?.();
  modeTap.classList.remove('is-hit');void modeTap.offsetWidth;modeTap.classList.add('is-hit');
  byId('mode-result').textContent=Math.abs(diff)<.045?'ピタッ！ ✨':(diff>0?'少し遅め！':'少し早め！');
}
function finishMode(){
  if(!state)return;
  const result=state;
  const {score,hits,meanSigned,meanAbs}=scoreBeats(result.targets.map(target=>target.hit),result.bpm,result.extra,4);
  const focusResult=document.activeElement===document.body||modePlayer.contains(document.activeElement);
  let message='';
  if(result.mode!=='practice'){
    const key='rizupita-mode-best-'+result.mode+'-'+result.bpm;
    try{
      const prev=Number(localStorage.getItem(key)??-1);
      if(score>prev){localStorage.setItem(key,String(score));message='自己ベストを更新！';}
    }catch{}
  }
  stopMode(true);
  announce('チャレンジ終了。');
  byId('mode-progress').textContent='';
  accentCues.hidden=true;
  modeTap.hidden=true;
  liveModeMeter.hidden=true;
  byId('mode-score').textContent=score;
  byId('mode-hits').textContent=hits+' / '+result.targets.length+' 拍成功';
  byId('mode-average-note').textContent=modeAverage.showAverage(meanSigned,meanAbs,result.bpm).note;
  modeSummary.hidden=false;
  byId('mode-result').textContent=message;
  modeStart.textContent='もう一度遊ぶ';
  latestModeResult={mode:result.mode,bpm:result.bpm,score};
  byId('mode-share').hidden=false;
  updateModeBest();
  if(byId('adaptive').checked){
    const next=adaptiveBpm(result.bpm,score);
    setModeTempo(next);
    byId('mode-result').textContent=message+' 次回は '+next+' BPM';
    window.dispatchEvent(new CustomEvent('rizupita:analytics',{detail:{name:'difficulty_adjust',params:{tempo:next,mode:result.mode}}}));
  }
  if(focusResult){
    byId('mode-summary-title').focus({preventScroll:true});
    modeSummary.scrollIntoView({block:'start'});
  }
  window.dispatchEvent(new CustomEvent('rizupita:mode-result',{detail:{mode:result.mode,bpm:result.bpm,score,hits}}));
  window.dispatchEvent(new CustomEvent('rizupita:analytics',{detail:{name:'mode_complete',params:{mode:result.mode,tempo:result.bpm,score}}}));
}
for(const pad of sidePads){
  pad.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    event.preventDefault();
    tapMode(event,pad.dataset.side);
  });
  pad.addEventListener('click',event=>{if(event.detail===0)tapMode(event,pad.dataset.side);});
}
window.addEventListener('keydown',event=>{
  if(state?.mode!=='alternate'||event.repeat||!['KeyF','KeyJ'].includes(event.code))return;
  event.preventDefault();
  tapMode(event,event.code==='KeyF'?'left':'right');
});
modeStart.addEventListener('click',beginMode);
modeStop.addEventListener('click',()=>{
  stopMode();
  byId('mode-result').textContent='中止しました。もう一度挑戦できます。';
  modeStart.focus({preventScroll:true});
});
modeTap.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  event.preventDefault();
  tapMode(event);
});
modeTap.addEventListener('click',event=>{if(event.detail===0)tapMode(event);});
modeTap.addEventListener('keydown',event=>{
 if((event.code==='Space'||event.code==='Enter')&&!event.repeat){event.preventDefault();event.stopPropagation();tapMode(event);}
});
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.code!=='Space'||event.repeat||!state||modeTap.disabled)return;
  if(event.target?.closest?.('button,input,select,textarea,a'))return;
  event.preventDefault();tapMode(event);
});
window.addEventListener('rizupita:begin',event=>{
  if(event.detail?.source!=='mode' && (state || modeStart.disabled))stopMode(true);
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&(state||modeStart.disabled)){stopMode();byId('mode-result').textContent='画面を切り替えたため中止しました。';}
});

async function shareModeResult() {
  if(!latestModeResult)return;
  const {mode:game,bpm,score}=latestModeResult;
  const title=specs[game].title;
  const link=new URL('/',location.origin);
  link.searchParams.set('game',game);
  link.hash='modes';
  const text=title+'で'+score+'点！ ('+bpm+' BPM) #リズピタ #リズム感テスト';
  if(navigator.share){
    try{await navigator.share({title:'リズピタ：'+title,text,url:link.toString()});return;}catch(error){if(error?.name==='AbortError')return;}
  }
  try{
    await navigator.clipboard.writeText(text+'\n'+link.toString());
    byId('mode-result').textContent='シェア用の文章をコピーしました ✓';
  }catch{
    byId('mode-result').textContent='コピーに失敗しました。ブラウザの共有機能をご利用ください。';
  }
}
byId('mode-share').addEventListener('click',shareModeResult);
const requestedMode=document.body.dataset.game||new URLSearchParams(location.search).get('game');
modeStart.disabled=false;
if(!selectMode(requestedMode))updateModeBest();
const preset=new URLSearchParams(location.search).get('bpm');
if(validBpm(preset)!==null)setModeTempo(preset);

// Create a shareable PNG locally in the browser. No scores or images leave the device.
let latest=null;
window.addEventListener('rizupita:result',event=>{latest=event.detail;});
function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
function createImage(){
  if(!latest)return null;
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const result=latest.result;
  const bg=ctx.createLinearGradient(0,0,1200,630);
  bg.addColorStop(0,'#181f49');bg.addColorStop(.55,'#302c67');bg.addColorStop(1,'#49407b');
  ctx.fillStyle=bg;ctx.fillRect(0,0,1200,630);
  ctx.strokeStyle='#ffffff18';ctx.lineWidth=26;
  for(let i=0;i<6;i++){ctx.beginPath();ctx.arc(1080,80,85+i*75,0,Math.PI*2);ctx.stroke();}
  ctx.fillStyle='#ffb38e';ctx.font='bold 42px sans-serif';ctx.fillText('♪ リズピタ',78,112);
  ctx.fillStyle='#ecebff';ctx.font='bold 35px sans-serif';ctx.fillText('あなたのリズム感は…',78,206);
  ctx.fillStyle='#fff';ctx.font='bold 165px sans-serif';ctx.fillText(String(result.score),76,404);
  ctx.fillStyle='#d5d0ff';ctx.font='bold 43px sans-serif';ctx.fillText('/ 100点',350,391);
  ctx.fillStyle='#ffbb9c';ctx.font='bold 32px sans-serif';ctx.fillText(latest.rank,80,471);
  ctx.fillStyle='#e2dcff';ctx.font='bold 26px sans-serif';ctx.fillText(result.bpm+' BPM・16拍',82,517);
  ctx.fillStyle='#ffffff1a';roundRect(ctx,631,155,500,382,28);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='bold 31px sans-serif';ctx.fillText('タップのタイミング分析',664,215);
  const hasData=Number.isFinite(result.meanSigned)&&Number.isFinite(result.meanAbs);
  const signed=hasData?Math.round(Math.abs(result.meanSigned)):null;
  const direction=!hasData?'記録なし':signed===0?'ほぼぴったり':result.meanSigned<0?'早め':'遅め';
  ctx.fillStyle='#ffd3bd';ctx.font='bold 29px sans-serif';ctx.fillText(hasData?'平均の偏り '+signed+' ms '+direction:'タップの記録なし',664,288);
  ctx.fillStyle='#e6e5f8';ctx.font='bold 26px sans-serif';ctx.fillText('平均ズレ '+(hasData?Math.round(result.meanAbs)+' ms':'—'),664,340);
  const left=667,width=426,center=left+width/2,limit=Math.min(.23,60/result.bpm*.44)*1000;
  const gradient=ctx.createLinearGradient(left,0,left+width,0);
  gradient.addColorStop(0,'#81baff');gradient.addColorStop(.49,'#c4ecc9');gradient.addColorStop(.51,'#c4ecc9');gradient.addColorStop(1,'#ff9fa9');
  ctx.fillStyle=gradient;roundRect(ctx,left,385,width,23,12);ctx.fill();
  ctx.fillStyle='#313657';ctx.fillRect(center-2,377,4,40);
  const needlePosition=center+(hasData?Math.max(-1,Math.min(1,result.meanSigned/limit))*width*.46:0);
  ctx.beginPath();ctx.arc(needlePosition,396.5,13,0,Math.PI*2);
  ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=5;ctx.strokeStyle=hasData&&result.meanSigned<-.5?'#4387df':hasData&&result.meanSigned>.5?'#ea7186':'#39a16d';ctx.stroke();
  ctx.font='bold 18px sans-serif';ctx.fillStyle='#e8e5fb';ctx.fillText('早い',left,445);ctx.fillText('0 ms',center-22,445);ctx.fillText('遅い',left+width-48,445);
  ctx.font='22px sans-serif';ctx.fillStyle='#d5cff3';ctx.fillText('あなたは何点？チャレンジしてみて！',665,498);
  ctx.fillStyle='#f6f2ff';ctx.font='bold 26px sans-serif';ctx.fillText('rizupita.vercel.app',80,589);
  ctx.textAlign='right';ctx.font='22px sans-serif';ctx.fillStyle='#e2dafa';ctx.fillText('#リズピタ #リズム感診断',1125,588);
  return canvas;
}
function imageBlob(canvas){
  return new Promise(resolve=>canvas.toBlob(blob=>resolve(blob),'image/png'));
}
function saveBlob(blob){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='rizupita-score.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function imageAction(share){
  const button=byId(share?'share-result-image':'save-result-image');
  if(!latest){return;}
  const old=button.textContent;button.disabled=true;button.textContent='画像を作成中…';
  try{
    const canvas=createImage();
    if(!canvas)throw Error('画像の作成に失敗しました。');
    const blob=await imageBlob(canvas);if(!blob)throw Error('画像の保存に失敗しました。');
    if(share&&navigator.share&&typeof File==='function'){
      const file=new File([blob],'rizupita-score.png',{type:'image/png'});
      if(navigator.canShare?.({files:[file]})){
        try{await navigator.share({title:'リズピタの診断結果',text:'リズム感診断で'+latest.result.score+'点！ あなたは何点？ #リズピタ',files:[file],url:location.origin+'/#diagnosis'});return;}
        catch(error){if(error?.name==='AbortError')return;}
      }
    }
    saveBlob(blob);
    button.textContent=share?'画像を保存しました ✓':'保存しました ✓';
  }catch(error){
    button.textContent='保存できませんでした';
  }finally{
    button.disabled=false;setTimeout(()=>{button.textContent=old;},1800);
  }
}
byId('save-result-image')?.addEventListener('click',()=>imageAction(false));
byId('share-result-image')?.addEventListener('click',()=>imageAction(true));
