import {defineConfig} from 'vite';
import {generatePages,pages,directory} from './scripts/game-pages.js';
generatePages();
export default defineConfig({
  plugins:[{name:'game-directory',transformIndexHtml:html=>html.replace('<!-- game-directory -->',directory)}],
  build:{rollupOptions:{input:['index.html',...Object.keys(pages).map(key=>'games/'+key+'/index.html')]}}
});
