import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const hash=createHash('sha256');
const urls=[];
function visit(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const file=dir+'/'+entry.name;
    if(entry.isDirectory()){visit(file);continue;}
    if(!/\.(html|css|js|webmanifest|png|svg)$/.test(file)||file.includes('/og.')||file.endsWith('/sw.js'))continue;
    urls.push(file.slice(4).replace(/index\.html$/,''));
    hash.update(file).update(readFileSync(file));
  }
}
visit('dist');
const worker=readFileSync('scripts/worker-template.js','utf8')
  .replace('__VERSION__',hash.digest('hex').slice(0,16))
  .replace('__URLS__',JSON.stringify(urls));
writeFileSync('dist/sw.js',worker);
