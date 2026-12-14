const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pages=Object.values(require('../content/pages.json'));
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
const routes=[...new Set([...pages.map(p=>p.route),'/privacy-policy/','/terms-and-conditions/'])];
const output='qa-results/hard-refresh';
fs.mkdirSync(output,{recursive:true});
const results=[];
const isStudio=route=>route==='/our-studio/';
const isCase=route=>route.startsWith('/work/');
const isService=route=>['/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'].includes(route);
async function state(page){
 return page.evaluate(()=>{
  const root=document.querySelector('.concept-12-root');
  const view=document.querySelector('.view.is-current')||root;
  const track=view?.querySelector('[data-studio-hero-track]');
  const first=track?.querySelector('[data-studio-hero-first]');
  const follow=track?.querySelector('[data-studio-hero-follow]');
  const style=el=>el?{opacity:Number(getComputedStyle(el).opacity),position:getComputedStyle(el).position,display:getComputedStyle(el).display,hidden:el.getAttribute('aria-hidden'),inert:el.hasAttribute('inert')}:null;
  return {ready:root?.dataset.conceptReady,route:root?.dataset.conceptRoute,staticMotion:root?.hasAttribute('data-static-motion'),studioMotion:track?.dataset.studioMotion,progress:track?.dataset.studioProgress,first:style(first),follow:style(follow),serviceMotion:view?.querySelector('[data-service-experience]')?.dataset.serviceMotion,caseReady:view?.querySelector('[data-case-experience]')?.dataset.caseReady,visibleViews:document.querySelectorAll('.view.is-current').length,h1:!!view?.querySelector('h1'),overflow:document.documentElement.scrollWidth-innerWidth};
 })
}
function checkStudioOpening(s,phase){
 assert.equal(s.first?.position,'absolute',phase+': first scene pinned');
 assert.equal(s.follow?.position,'absolute',phase+': second scene pinned');
 assert(s.first.opacity>.95,phase+': first scene visible');
 assert(s.follow.opacity<.05,phase+': second scene hidden');
}
(async()=>{
 for(const profile of [{name:'desktop',engine:chromium,options:{viewport:{width:1440,height:900}}},{name:'iphone',engine:webkit,options:{...devices['iPhone 13']}}]){
  const browser=await profile.engine.launch({headless:true});
  try{
   for(const route of routes){
    const context=await browser.newContext({...profile.options,reducedMotion:'no-preference'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error'&&/SHOWSET .*failed|SHOWSET .*disabled/.test(m.text()))errors.push(m.text())});
    let release;
    const gate=new Promise(resolve=>release=resolve);
    let hold=true;
    // Freeze only JavaScript chunks, preserving HTML, CSS and all images.
    await page.route('**/_next/static/**',async request=>{if(hold&&request.request().resourceType()==='script')await gate;await request.continue().catch(()=>{})});
    try{
     const resp=await page.goto(base+route,{waitUntil:'commit'});
     assert.equal(resp.status(),200);
     await page.locator('.concept-12-root h1').first().waitFor({state:'attached'});
     await page.waitForFunction(()=>document.styleSheets.length>0,null,{timeout:8000});
     await page.waitForTimeout(150);
     const initial=await state(page);
     if(isStudio(route)){
      checkStudioOpening(initial,'pre-hydration');
      // WebKit waits for document fonts during screenshots, which can deadlock while deferred chunks are deliberately blocked.
      // The pre-hydration layout assertions above remain mandatory on both engines.
      if(profile.name==='desktop')await page.screenshot({path:output+'/'+profile.name+'-studio-first-paint.png',timeout:8000});
     }
     hold=false;release();
     const legal=route==='/privacy-policy/'||route==='/terms-and-conditions/';
     if(!legal)await page.locator('.concept-12-root[data-concept-ready=true]').waitFor({timeout:15000});
     await page.waitForTimeout(200);
     const ready=await state(page);
     assert(ready.h1,'primary heading missing');
     assert(ready.overflow<=2,'horizontal overflow');
     if(!legal)assert.equal(ready.visibleViews,1);
     if(isStudio(route)){
      assert.equal(ready.studioMotion,'on');
      checkStudioOpening(ready,'hydrated opening');
      await page.evaluate(()=>{const t=document.querySelector('[data-studio-hero-track]');window.scrollTo({top:t.offsetTop+(t.offsetHeight-innerHeight)*.8,behavior:'instant'})});
      await page.waitForFunction(()=>{const t=document.querySelector('[data-studio-hero-track]');return Number(t?.dataset.studioProgress)>.7&&Number(getComputedStyle(t.querySelector('[data-studio-hero-follow]')).opacity)>.95},{},{timeout:5000});
      await page.reload({waitUntil:'load'});
      await page.locator('.concept-12-root[data-concept-ready=true]').waitFor({timeout:15000});
      await page.waitForTimeout(200);
      const refreshed=await state(page);
      checkStudioOpening(refreshed,'hard refresh after scroll');
      assert.equal(refreshed.studioMotion,'on');
      await page.screenshot({path:output+'/'+profile.name+'-studio-refreshed.png',timeout:8000});
     }else{
      await page.reload({waitUntil:'load'});
      if(!legal)await page.locator('.concept-12-root[data-concept-ready=true]').waitFor({timeout:15000});
      const refreshed=await state(page);
      if(isService(route))assert.equal(refreshed.serviceMotion,'on');
      if(isCase(route))assert.equal(refreshed.caseReady,'true');
      assert(refreshed.h1,'refresh primary heading missing');
      assert(refreshed.overflow<=2,'refresh horizontal overflow');
     }
     assert.deepEqual(errors,[]);
     results.push({profile:profile.name,route,pass:true});console.log('PASS',profile.name,route);
    }catch(e){results.push({profile:profile.name,route,pass:false,error:String(e)});console.log('FAIL',profile.name,route,String(e))}
    finally{hold=false;release();await context.close()}
   }
   for(const options of [{reducedMotion:'reduce'},{javaScriptEnabled:false}]){
    const context=await browser.newContext({...profile.options,...options});
    try{
     const page=await context.newPage();await page.goto(base+'/our-studio/',{waitUntil:'load'});
     if(options.reducedMotion)await page.locator('.concept-12-root[data-concept-ready=true]').waitFor({timeout:15000});
     const s=await state(page);
     assert.equal(s.first.position,'relative');
     assert.equal(s.follow.position,'relative');
     assert.equal(s.first.opacity,1);
     assert.equal(s.follow.opacity,1);
     results.push({profile:profile.name,mode:options.reducedMotion?'reduced-motion':'no-js',pass:true});
    }catch(e){results.push({profile:profile.name,mode:JSON.stringify(options),pass:false,error:String(e)})}
    finally{await context.close()}
   }
  }finally{await browser.close()}
 }
 fs.writeFileSync(output+'/report.json',JSON.stringify(results,null,2));
 assert(results.every(x=>x.pass),'Hard refresh failures: '+JSON.stringify(results.filter(x=>!x.pass)));
})().catch(error=>{console.error(error);process.exitCode=1});
