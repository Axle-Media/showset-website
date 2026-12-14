import { readFile, writeFile, mkdir, stat, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

// Preserve approved crops and derivatives. Only supplement uncovered local photographs.
const existing = JSON.parse(await readFile('lib/concept-12/image-replacements.json','utf8'));
const covered = new Set(existing.flatMap(p=>[p.src,p.mobile,...p.variants.map(v=>v.src)]));
// Build smaller derivatives from the already approved mobile crops themselves.
// Never substitute a different crop or upscale a photograph.
const mobileCrops=new Set(existing.map(p=>p.mobile).filter(Boolean));
const sources = new Set(mobileCrops);
for(const root of ['content','lib/concept-12']) {
  for(const name of await readdir(root)) {
    if(!/\.(json|js|ts)$/.test(name) || /image-replacements|generated-responsive-media/.test(name)) continue;
    const text = await readFile(join(root,name),'utf8');
    for(const match of text.matchAll(/\/(?:media|concept-12)\/[\w./-]+\.(?:webp|jpe?g|png)\b/gi)) {
      if(!covered.has(match[0])&&!/\/optimized\/|-(?:480w|960w|mobile)\./.test(match[0]))sources.add(match[0]);
    }
  }
}
const root=resolve('public'),out=join(root,'media/optimized');
await mkdir(out,{recursive:true});
const manifest={};
let created=0,originalBytes=0,smallBytes=0;
for(const src of [...sources].sort()){
  const file=resolve(root,'.'+src);
  if(!file.startsWith(root+'/'))continue;
  let size,metadata;
  try{size=(await stat(file)).size;metadata=await sharp(file).metadata()}catch{continue}
  const {width,height,orientation,pages}=metadata;
  if(!width||!height||orientation>1||pages>1||metadata.hasAlpha||width<640)continue;
  const variants=[];
  const hash=createHash('sha256').update(await readFile(file)).digest('hex').slice(0,20);
  for(const w of (mobileCrops.has(src)?[480,640,800,960]:[480,960,1440]).filter(w=>w<width)){
    const name=hash+'-'+w+'w.webp';
    const buffer=await sharp(file).resize({width:w,withoutEnlargement:true}).webp({quality:82,effort:4}).toBuffer();
    if(buffer.length>=size*.9)continue;
    await writeFile(join(out,name),buffer);
    variants.push({src:'/media/optimized/'+name,width:w});
    created++;
    if(w===480){originalBytes+=size;smallBytes+=buffer.length}
  }
  variants.push({src,width});
  manifest[src]={width,height,variants};
}
await writeFile('lib/concept-12/generated-responsive-media.json',JSON.stringify(manifest,null,2)+'\n');
console.log('RESPONSIVE_MEDIA '+JSON.stringify({supplemented:Object.keys(manifest).length,created,originalBytes,smallBytes}));
