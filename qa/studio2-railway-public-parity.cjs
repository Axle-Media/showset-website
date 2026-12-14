// Compare real rendered approved public pages against the Studio integration.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const baseline=process.env.SHOWSET_BASELINE_URL;
const candidate=process.env.SHOWSET_CANDIDATE_URL;
const routes=['/','/events-experiences/','/creative-design/','/digital-marketing/','/content-production/','/our-studio/','/our-work/','/contact/','/work/the-amaze-ball/','/work/made-to-be-remembered/','/work/provault/'];
const widths=[390,768,1440,1895];
const out='qa-results/public-parity';
fs.mkdirSync(out,{recursive:true});
const results=[];
async function capture(browser,base,route,width,tag){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',deviceScaleFactor:1});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  const response=await page.goto(base+route);
  assert.equal(response.status(),200,route);
  await page.locator('[data-concept-ready="true"]').waitFor();
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
  const snap=await page.evaluate(()=>{
   const root=document.querySelector('.concept-12-root');
   if(!root)throw Error('Missing site root');
   const view=root.querySelector('.view.is-current')||root.querySelector('#main');
   const nodes=[...new Set([...root.querySelectorAll('#site-header, footer'),view,...view.querySelectorAll('h1,h2,h3,p,button[type=submit],a.solid-link,.service-final,.studio-final,.work-final,.case-closing,#ending,[data-section]')])];
   return {
    title:document.title,
    width:document.documentElement.scrollWidth,
    elements:nodes.filter(Boolean).map(el=>{
     const s=getComputedStyle(el),r=el.getBoundingClientRect();
     const visible=!!r.width&&!!r.height&&s.display!=='none'&&s.visibility!=='hidden';
     if(!visible)return null;
     return {tag:el.tagName,cls:el.className.toString(),text:el.matches('h1,h2,h3,p,a,button')?el.innerText.trim().replace(/\s+/g,' '):'',style:[s.fontSize,s.fontWeight,s.lineHeight,s.color,s.backgroundColor,s.textAlign,s.display,s.paddingTop,s.paddingBottom],bounds:[r.x,r.y+scrollY,r.width,r.height].map(n=>Math.round(n*10)/10)};
    }).filter(Boolean),
    photos:[...view.querySelectorAll('img')].map(i=>({src:i.getAttribute('src'),srcset:i.getAttribute('srcset'),alt:i.getAttribute('alt'),picture:i.parentElement?.querySelector('source')?.getAttribute('srcset')||null})),
   };
  });
  assert.deepEqual(errors,[],route+' page errors');
  await page.screenshot({path:out+'/'+tag+'-'+(route.replace(/\//g,'-')||'home')+'-'+width+'.png',animations:'disabled'});
  return snap;
 }finally{await context.close()}
}
(async()=>{
 assert(baseline&&candidate);
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of widths)for(const route of routes){
   const a=await capture(browser,baseline,route,width,'baseline');
   const b=await capture(browser,candidate,route,width,'candidate');
   const differences=[];
   if(a.title!==b.title)differences.push({type:'title',baseline:a.title,candidate:b.title});
   if(a.width!==b.width)differences.push({type:'document width',baseline:a.width,candidate:b.width});
   if(a.elements.length!==b.elements.length)differences.push({type:'element count',baseline:a.elements.length,candidate:b.elements.length});
   for(let i=0;i<Math.min(a.elements.length,b.elements.length);i++){
    const x=a.elements[i],y=b.elements[i];
    // Ignore class changes (editor metadata), not actual rendered content/style.
    if(x.tag!==y.tag||x.text!==y.text||JSON.stringify(x.style)!==JSON.stringify(y.style)||x.bounds.some((n,j)=>Math.abs(n-y.bounds[j])>2))
      differences.push({type:'element',index:i,baseline:x,candidate:y});
   }
   if(JSON.stringify(a.photos)!==JSON.stringify(b.photos))differences.push({type:'photos',baseline:a.photos,candidate:b.photos});
   results.push({route,width,pass:!differences.length,differences});
   console.log('PUBLIC_PARITY '+JSON.stringify({route,width,pass:!differences.length,differences:differences.length,first:differences[0]}));
  }
 }finally{await browser.close();fs.writeFileSync(out+'/comparison.json',JSON.stringify(results,null,2))}
 assert.equal(results.length,routes.length*widths.length);
 assert(results.every(x=>x.pass),'Public page parity differs: inspect comparison.json');
})().catch(e=>{console.error(e);process.exitCode=1});
