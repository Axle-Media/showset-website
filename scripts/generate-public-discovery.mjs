import {readFile,writeFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
const pages=Object.values(JSON.parse(await readFile('content/pages.json','utf8')));
const origin='https://showset.co.za';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const absolute=src=>origin+src;
const validPath=src=>typeof src==='string'&&/^\/(?:media|concept-12)\/[\w./-]+\.(?:webp|jpe?g|png)$/i.test(src)&&!src.includes('..');
const publicRoot=resolve('public');
const rows=[];
let imageCount=0;
for(const page of pages){
 if(page.route==='/services/')continue;
 const candidates=new Set();
 const add=src=>{if(validPath(src))candidates.add(src)};
 for(const section of page.sections||[]){
  add(section.image);
  for(const item of section.items||[])add(item.image);
 }
 const walk=(value,key='')=>{
  if(typeof value==='string'&&/image|photo|src|poster|before|after/i.test(key))add(value);
  else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))walk(v,k);
 };
 walk(page.caseExperience);
 const images=[];
 for(const src of candidates){
  try{if((await stat(resolve(publicRoot,'.'+src))).isFile())images.push(src)}catch{}
 }
 imageCount+=images.length;
 rows.push('<url><loc>'+esc(absolute(page.route))+'</loc>'+images.map(src=>'<image:image><image:loc>'+esc(absolute(src))+'</image:loc></image:image>').join('')+'</url>');
}
for(const route of ['/privacy-policy/','/terms-and-conditions/'])rows.push('<url><loc>'+absolute(route)+'</loc></url>');
await writeFile('public/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+rows.join('\n')+'\n</urlset>\n');
await writeFile('public/robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n');
console.log('DISCOVERY_SITEMAP '+JSON.stringify({canonicalPages:rows.length,imageAssociations:imageCount}));

 // Experimental AI-readable index: generated from the same authored data as
 // the public sitemap. This is not a ranking signal or a crawler directive.
const canonicalPages=pages.filter(page=>page.route!=='/services/');
const home=canonicalPages.find(page=>page.route==='/');
if(!home)throw new Error('Missing homepage for public discovery');
const tidy=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const markdown=value=>tidy(value).replace(/[\\\[\]]/g,'\\$&');
const entry=page=>'- ['+markdown(page.title)+']('+absolute(page.route)+'): '+tidy(page.seo.description)+(page.caseExperience?.demo?' (Creative concept study.)':'');
const sections=[
 ['Services',canonicalPages.filter(page=>['/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'].includes(page.route))],
 ['Studio and contact',canonicalPages.filter(page=>['/our-studio/','/our-work/','/contact/'].includes(page.route))],
 ['Portfolio projects',canonicalPages.filter(page=>page.route.startsWith('/work/'))],
];
const llms=['# Showset','','> '+tidy(home.seo.description),'','Based in Cape Town, South Africa. Available for projects nationwide across South Africa and internationally in all four disciplines: events and experiences, creative and design, digital and marketing, content and production.','',entry(home),'',
 ...sections.flatMap(([title,items])=>['## '+title,'',...items.map(entry),'']),
 '## Optional','','- [Privacy Policy]('+absolute('/privacy-policy/')+'): Personal information and privacy practices.',
 '- [Terms & Conditions]('+absolute('/terms-and-conditions/')+'): Website usage and terms.',''].join('\n');
await writeFile('public/llms.txt',llms);
console.log('DISCOVERY_LLMS '+JSON.stringify({canonicalPages:canonicalPages.length,legalPages:2}));
