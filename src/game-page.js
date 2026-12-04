import './style.css';
import './extras.css';
import './analytics.js';
import './training.js';
import './engagement.js';

if(document.querySelector('#mode-start')){
  import('./extras.js');
  document.querySelector('.focus-exit').addEventListener('click',event=>{
    const paused=document.body.classList.toggle('focus-paused');
    event.currentTarget.textContent=paused?'集中表示に戻す ◎':'通常表示に戻す ✕';
  });
}else{
  import('./tempo-lab.js');
}
