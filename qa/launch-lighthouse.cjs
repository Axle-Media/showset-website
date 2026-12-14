// Lighthouse lab scores for each distinct visual template. The all-route
// browser audit separately records transferred bytes, LCP/CLS and errors.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
const dir='qa-results/launch/lighthouse';
fs.mkdirSync(dir,{recursive:true});
const routes=['/','/our-studio/','/events-experiences/','/creative-design/','/digital-marketing/','/content-production/','/our-work/','/work/the-amaze-ball/','/contact/','/privacy-policy/'];
const cli=path.resolve('node_modules/lighthouse/cli/index.js');
const results=[];
for(const profile of ['mobile','desktop']){
 for(const route of routes){
  const name=profile+'-'+(route.replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'home');
  const filename=path.resolve(dir,name+'.json');
  const args=[cli,base+route,'--quiet','--output=json','--output-path='+filename,'--only-categories=performance,accessibility,best-practices,seo','--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage','--max-wait-for-load=20000'];
  if(profile==='desktop')args.push('--preset=desktop');
  const run=spawnSync(process.execPath,args,{env:{...process.env,CHROME_PATH:chromium.executablePath()},encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
  if(run.status!==0||!fs.existsSync(filename)){
   results.push({profile,route,error:(run.stderr||run.error?.message||'Lighthouse did not return a report').slice(-1500)});
   console.log('LIGHTHOUSE_ERROR '+JSON.stringify(results.at(-1)));
   continue;
  }
  const data=JSON.parse(fs.readFileSync(filename,'utf8'));
  const scores=Object.fromEntries(Object.entries(data.categories||{}).map(([k,v])=>[k,Math.round((v.score??0)*100)]));
  const metrics=Object.fromEntries(['largest-contentful-paint','cumulative-layout-shift','total-blocking-time','speed-index','first-contentful-paint'].map(k=>[k,data.audits[k]?.numericValue??null]));
  const issues=Object.values(data.audits||{}).filter(x=>x.scoreDisplayMode==='numeric'&&x.score!==null&&x.score<.9).sort((a,b)=>a.score-b.score).slice(0,8).map(x=>({id:x.id,displayValue:x.displayValue,score:x.score}));
  const details=Object.fromEntries(['lcp-breakdown-insight','lcp-discovery-insight','cls-culprits-insight','largest-contentful-paint-element','render-blocking-insight','network-dependency-tree-insight','image-delivery-insight','cache-insight'].filter(k=>data.audits[k]?.details).map(k=>[k,data.audits[k].details]));
  fs.writeFileSync(path.join(dir,name+'-diagnostics.json'),JSON.stringify(details,null,2));
  if(profile==='mobile'&&(scores.performance<90||route==='/'||route==='/our-work/'))console.log('PERFORMANCE_DIAGNOSTICS '+JSON.stringify({route,details}).slice(0,18000));
  results.push({profile,route,scores,metrics,issues,runtimeError:data.runtimeError?.code||null});
  console.log('LIGHTHOUSE '+JSON.stringify(results.at(-1)));
 }
}
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(results,null,2));
const belowTarget=results.filter(r=>r.profile==='mobile'&&r.scores&&r.scores.performance<90);
console.log('MOBILE_PERFORMANCE_GATE '+JSON.stringify({target:90,passed:belowTarget.length===0,belowTarget:belowTarget.map(r=>({route:r.route,score:r.scores.performance}))}));
if(results.some(r=>r.error||r.runtimeError)||belowTarget.length)process.exitCode=1;
