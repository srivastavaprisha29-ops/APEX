import {mkdir,cp,readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const pkg=new URL('node_modules/three/',root);
const meta=JSON.parse(await readFile(new URL('package.json',pkg),'utf8'));
if(meta.version!=='0.170.0')throw Error('Unexpected Three.js version');
const target=new URL('dist/vendor/three/',root);
await mkdir(target,{recursive:true});
for(const path of ['build','examples/jsm','LICENSE'])await cp(new URL(path,pkg),new URL(path,target),{recursive:true});
