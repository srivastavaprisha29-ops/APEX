import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=new URL('../dist/',import.meta.url);
const entries={};
async function walk(dir,prefix=''){
 for(const item of await readdir(dir,{withFileTypes:true})){
  const path=prefix+item.name;
  if(path==='build-manifest.json')continue;
  const url=new URL(item.name+(item.isDirectory()?'/':''),dir);
  if(item.isDirectory())await walk(url,path+'/');
  else if(item.isFile()){const bytes=await readFile(url);entries[path]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};}
 }
}
await walk(root);
await writeFile(new URL('build-manifest.json',root),JSON.stringify({schema:1,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),files:Object.fromEntries(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b)))},null,2)+'\n');
