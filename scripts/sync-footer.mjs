// Keep static, no-JavaScript footer markup identical on every published page.
// Update the footer in index.html, then run: node scripts/sync-footer.mjs
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const pattern=/<footer\b[^>]*\bjn-premium-footer\b[^>]*>[\s\S]*?<\/footer>/i;
const canonical=readFileSync(join(root,'index.html'),'utf8').match(pattern)?.[0];
if(!canonical)throw new Error('Shared footer missing in index.html');
for(const name of readdirSync(root).filter(name=>name.endsWith('.html')&&name!=='index.html')){
  const path=join(root,name),source=readFileSync(path,'utf8');
  if(!pattern.test(source))throw new Error('Shared footer missing in '+name);
  const updated=source.replace(pattern,()=>canonical);
  if(updated!==source)writeFileSync(path,updated);
}
