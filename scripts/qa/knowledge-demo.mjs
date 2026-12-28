import { stripTypeScriptTypes } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const modules=['graph','model','journal','check','transfer','bank','coach','feedback','figures'];
const code=modules.map(file=>stripTypeScriptTypes(readFileSync('src/session/knowledge/'+file+'.ts','utf8'))
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const template=readFileSync('scripts/qa/study.html','utf8');
const html=template.replace('/*ENGINE*/',()=>code);
new Function(html.split('<script>')[1].split('</script>')[0]);
writeFileSync(process.argv[2]||'Physicsapp-I54.html',html);
