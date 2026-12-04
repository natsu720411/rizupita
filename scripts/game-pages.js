import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {specs} from '../src/game-catalog.js';

export const pages={...specs,
  quiz:{title:'BPM当てクイズ',desc:'12拍の音を聴き、耳で推定したBPMを入力して実際のテンポとの差を確かめよう。'},
  subdivision:{title:'8ビート・16ビート練習',desc:'1拍を2つ・4つに分け、ダンスやカラオケに使える細かいリズムを聴き分けよう。'}
};
const directory='<nav class="game-directory" aria-label="ゲーム別ページ">'+Object.entries(pages).map(([key,game])=>'<a href="/games/'+key+'/">'+game.title+'</a>').join('')+'</nav>';
const home=readFileSync('index.html','utf8');
const player=home.split('<!-- player-start -->')[1].split('<!-- player-end -->')[0];
const lab=home.match(/<section class="container" id="tempo-lab"[\s\S]*?<\/section>/)[0];
const tips={
  alternate:'ダンスの練習では「1・2・3・4」と数えながら、左右の足に体重を移す感覚で押します。まず80 BPMから始めましょう。',
  silence:'カラオケの間奏を想定して、後半も頭の中で4拍ずつ数えます。最後に平均のズレを確認しましょう。',
  tempo:'4拍ごとに元の速さ、約1.2倍、約0.85倍、元の速さの順で切り替わります。切り替わった直後の1拍を意識しましょう。'
};
export function generatePages(){
  for(const [key,{title,desc,help}] of Object.entries(pages)){
    const url='https://rizupita.vercel.app/games/'+key+'/';
    const isLab=!specs[key];
    const content=isLab?lab:player.replace('id="mode-start"', 'disabled id="mode-start"');
    const engine=isLab?'tempo-lab':'extras';
    const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}｜無料リズム練習・リズピタ</title><meta name="description" content="${desc}">
<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}｜リズピタ"><meta property="og:description" content="${desc}">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/favicon.svg"></head>
<body data-game="${key}"><main class="container game-page"><a class="brand" href="/">♪ リズピタ</a>
<h1>${title}</h1><p>${desc}</p><p>${tips[key]||help||''}</p><p role="status" id="lesson-note"></p>
${content}<a href="/#course">7日間コースへ</a> · <a href="/#diagnosis">リズム感を診断する</a>
${directory}</main><script type="module" src="/src/game-page.js"></script><script type="module" src="/src/${engine}.js"></script></body></html>`;
    mkdirSync('games/'+key,{recursive:true});
    writeFileSync('games/'+key+'/index.html',html);
  }
}
export {directory};
