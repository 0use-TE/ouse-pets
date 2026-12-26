// Inline only the resources actually referenced by the desktop.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(path.join(root,name),'utf8');
const file = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,(_,src)=>'<style>'+read(src)+'</style>')
  .replace(/<script src="([^"]+)" defer><\/script>/g,'')
  .replace('</body>',()=>['icons','faces','idle','pet','wall','desktop'].map(name=>'<script>\n'+read('src/'+name+'.js')+'\n</script>').join('\n')+'\n</body>')
  .replace(/assets\/[a-z]+\.png/g,src=>'data:image/png;base64,'+fs.readFileSync(path.join(root,src)).toString('base64'));
const out=path.join(root,'dist','扣嘚桌宠.html');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,file);
console.log(out);
