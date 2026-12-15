const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const https=require('node:https');
const {createHash}=require('node:crypto');
// Undici fetch may replace Host with the URL authority. Use a raw request
// and assert the actual response, not a request to the default loopback host.
const hostRequest=(pathname,host,extraHeaders={})=>new Promise((resolve,reject)=>{
 const url=new URL(pathname,base),transport=url.protocol==='https:'?https:http;
 const req=transport.request(url,{method:'GET',headers:{Host:host,...extraHeaders}},res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.once('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString('utf8')}))});
 req.setTimeout(10000,()=>req.destroy(new Error('host request timeout')));req.on('error',reject);req.end();
});
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
const routes=[...new Set([...Object.values(require('../content/pages.json')).map(p=>p.route),'/privacy-policy/','/terms-and-conditions/'])];
const out='qa-results/launch';
fs.mkdirSync(out,{recursive:true});
const report={security:[],routes:[],accessibility:[],issues:[]};
const check=(label,pass,detail)=>{report.security.push({label,pass:!!pass,detail});console.log((pass?'PASS ':'FAIL ')+label+(detail!==undefined?' '+JSON.stringify(detail):''))};
const cleanURL=value=>{try{const u=new URL(value);return u.origin+u.pathname}catch{return String(value).split('?')[0].slice(0,100)}};
async function security(){
 const home=await fetch(base+'/');
 check('CSP report-only resource monitoring retained',home.headers.has('content-security-policy-report-only'));
 const enforced=home.headers.get('content-security-policy')||'';
 check('enforced document CSP restrictions',["object-src 'none'","base-uri 'self'","frame-ancestors 'self'","form-action 'self' mailto:"].every(v=>enforced.includes(v)),enforced);
 const compressed=await hostRequest('/','showset.co.za',{'Accept-Encoding':'gzip'});
 check('HTML compression available',compressed.status===200&&compressed.headers['content-encoding']==='gzip',compressed.headers['content-encoding']||null);
 const negotiated=await hostRequest('/','showset.co.za',{'Accept-Encoding':'br, gzip'});
 check('Compressed HTML negotiates supported encoding',negotiated.status===200&&['br','gzip'].includes(negotiated.headers['content-encoding']),negotiated.headers['content-encoding']||null);
 for(const path of ['/favicon.ico','/brand/approved-icon.png']){
  const icon=await fetch(base+path);
  check('approved icon available '+path,icon.status===200&&/^image\//.test(icon.headers.get('content-type')||''));
 }
 const llms=await fetch(base+'/llms.txt');
 check('AI discovery file publicly accessible',llms.status===200&&(await llms.text()).startsWith('# Showset'));
 check('nosniff',home.headers.get('x-content-type-options')==='nosniff');
 check('frame protection',home.headers.get('x-frame-options')==='SAMEORIGIN');
 check('referrer policy',!!home.headers.get('referrer-policy'));
 check('no powered-by header',!home.headers.has('x-powered-by'));
 const prod=await hostRequest('/','showset.co.za');
 check('canonical host HSTS',/max-age=86400/.test(prod.headers['strict-transport-security']||''));
 const www=await hostRequest('/our-studio/','www.showset.co.za');
 check('www redirect preserves path',www.status===308&&www.headers.location==='https://showset.co.za/our-studio/',{status:www.status,location:www.headers.location});
 for(const [path,expected] of [['/','https://showset.co.za/'],['/work/provault/?utm_source=linkedin','https://showset.co.za/work/provault/?utm_source=linkedin']]){
  const r=await hostRequest(path,'www.showset.co.za');
  check('www redirect '+path,r.status===308&&r.headers.location===expected,{status:r.status,location:r.headers.location});
 }
 const apex=await hostRequest('/our-studio/','showset.co.za');
 check('canonical domain does not redirect',apex.status===200,{status:apex.status,location:apex.headers.location});
 const preview=await hostRequest('/','showset-web-production.up.railway.app');
 check('preview noindex',/noindex/.test(preview.headers['x-robots-tag']||''));
 const health=await fetch(base+'/api/health/');
 check('liveness',health.status===200&&JSON.stringify(await health.json())==='{"status":"ok"}');
 check('health not cached',/no-store/.test(health.headers.get('cache-control')||''));
 const homeResponse=await fetch(base+'/');
 const homeMarkup=await homeResponse.text();
 const derivative=homeMarkup.match(/\/media\/optimized\/v3\/([a-f0-9]{64})-\d+w\.webp/);
 check('content-addressed responsive image published',!!derivative);
 if(derivative){
  const r=await fetch(base+derivative[0]);
  const hash=createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex');
  check('generated derivative bytes match immutable URL',r.status===200&&hash===derivative[1]);
  check('generated derivative cache policy',/max-age=31536000/.test(r.headers.get('cache-control')||'')&&/immutable/.test(r.headers.get('cache-control')||''),r.headers.get('cache-control'));
 }
 const mutable=await fetch(base+'/media/showset/01-home-hero.webp');
 check('editable originals remain revalidatable',mutable.status===200&&!/immutable/.test(mutable.headers.get('cache-control')||''),mutable.headers.get('cache-control'));
 check('HTML not immutable',!/immutable/.test(homeResponse.headers.get('cache-control')||''));
 const config=await fetch(base+'/api/analytics-config/');
 const disabled=await config.json();
 check('non-public host analytics disabled',disabled.measurementId===null&&disabled.pixelId===null);
 const productionConfig=await hostRequest('/api/analytics-config/','showset.co.za');
 const productionIds=JSON.parse(productionConfig.body);
 check('real production Host resolves both tracking IDs',productionConfig.status===200&&productionIds.measurementId==='G-TEST1234'&&productionIds.pixelId==='2678459872671253');
 check('analytics config not cached',/no-store/.test(productionConfig.headers['cache-control']||''));
 const spoof=await hostRequest('/api/analytics-config/','untrusted.example',{'X-Forwarded-Host':'showset.co.za'});
 const spoofIds=JSON.parse(spoof.body);
 check('forwarded hostname cannot activate trackers on unknown Host',spoofIds.measurementId===null&&spoofIds.pixelId===null);
 for(const target of ['/studio/','/studio-preview/','/local-studio-backup.html','/.env','/.env.local','/.git/config','/package.json','/package-lock.json','/api/studio/','/api/credentials/']){
  const r=await fetch(base+target,{redirect:'manual'});
  check('private path not exposed '+target,[403,404,308].includes(r.status)&&!(r.status===308&&((await fetch(new URL(r.headers.get('location'),base))).status===200)),r.status);
 }
 const sitemap=await (await fetch(base+'/sitemap.xml')).text();
 const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 check('canonical sitemap inventory',urls.length===routes.length-1&&new Set(urls).size===urls.length,urls.length);
 const robots=await (await fetch(base+'/robots.txt')).text();
 check('public crawl and API exclusion',robots.includes('Allow: /')&&robots.includes('Disallow: /api/')&&robots.includes('https://showset.co.za/sitemap.xml'));
}
async function browse(profile){
 const browser=await profile.engine.launch({headless:true});
 try{
  for(const route of routes){
   const context=await browser.newContext({...profile.options,reducedMotion:'reduce'});
   await context.addInitScript(()=>{
    window.__audit={csp:[],lcp:0,cls:0,longTasks:0};
    document.addEventListener('securitypolicyviolation',e=>{let uri=e.blockedURI;try{const u=new URL(uri);uri=u.origin+u.pathname}catch{};window.__audit.csp.push({directive:e.effectiveDirective,blocked:uri,disposition:e.disposition})});
    for(const type of ['largest-contentful-paint','layout-shift','longtask']){
     try{new PerformanceObserver(list=>{for(const e of list.getEntries()){
      if(type==='largest-contentful-paint')window.__audit.lcp=e.startTime;
      else if(type==='layout-shift'&&!e.hadRecentInput)window.__audit.cls+=e.value;
      else if(type==='longtask')window.__audit.longTasks++;
     }}).observe({type,buffered:true})}catch{}
    }
   });
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e).slice(0,160)));
   try{
    const response=await page.goto(base+route,{waitUntil:'load',timeout:30000});
    assert.equal(response.status(),200);
    if(!route.endsWith('-policy/')&&!route.endsWith('-conditions/'))await page.locator('.concept-12-root[data-concept-ready=true]').waitFor({timeout:15000});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(250);
    const favicon=await page.locator('head link[rel="icon"]').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
    assert(favicon.some(href=>href?.split('?')[0]==='/favicon.ico'),'Explicit favicon metadata missing');
    assert.equal(await page.locator('head link[rel="alternate"][href="/llms.txt"][type="text/plain"]').count(),1,'AI overview discovery link');
    if(!route.endsWith('-policy/')&&!route.endsWith('-conditions/')){
     const logos=await page.locator('a.brand img.approved-wordmark').evaluateAll(images=>images.map(i=>({footer:!!i.closest('footer'),loading:i.getAttribute('loading'),priority:i.getAttribute('fetchpriority'),alt:i.getAttribute('alt')})));
     assert(logos.some(i=>i.footer)&&logos.some(i=>!i.footer),'Expected header and footer logos');
     assert(logos.every(i=>i.footer?i.loading==='lazy'&&i.priority==='low':i.loading==='eager'),'Logo loading attributes must survive hydration');
     const social=await page.locator('a[data-footer-social][href]').evaluateAll(links=>links.map(a=>({text:a.textContent.trim(),label:a.getAttribute('aria-label')})));
     assert.equal(social.length,3);assert(social.every(a=>/^Showset on (Facebook|Instagram|LinkedIn)$/.test(a.label)&&a.text.includes(a.label)),'Descriptive social links must survive hydration');
    }
    const metrics=await page.evaluate(()=>{
     const nav=performance.getEntriesByType('navigation')[0];
     const resources=performance.getEntriesByType('resource');
     const size=filter=>Math.round(resources.filter(filter).reduce((sum,r)=>sum+r.transferSize,0));
     const current=document.querySelector('.view.is-current')||document.querySelector('main')||document.body;
     const h1=[...current.querySelectorAll('h1')].filter(el=>el.getClientRects().length).length;
     return {...window.__audit,ttfb:nav.responseStart,dcl:nav.domContentLoadedEventEnd,resources:resources.length,totalBytes:size(()=>true),scriptBytes:size(r=>r.initiatorType==='script'||/\.js(?:\?|$)/.test(r.name)),imageBytes:size(r=>r.initiatorType==='img'),h1,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,canonical:document.querySelector('link[rel=canonical]')?.href}
    });
    // Service closing artwork must fill the actual section, not a fixed
    // reference canvas that leaves an unpatterned strip above the footer.
    if(['/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'].includes(route)){
     const pattern=await page.locator('.view.is-current .service-close--editorial').evaluate(el=>{
      const p=getComputedStyle(el,'::before');
      return {sectionHeight:el.clientHeight,patternHeight:parseFloat(p.height),top:parseFloat(p.top),bottom:parseFloat(p.bottom),visible:p.display!=='none'&&p.backgroundImage.includes('studio-cta-pattern.svg')};
     });
     console.log('SERVICE_CLOSE_PATTERN '+JSON.stringify({profile:profile.name,route,...pattern}));
     assert(pattern.visible&&Math.abs(pattern.sectionHeight-pattern.patternHeight)<=1&&pattern.top===0&&pattern.bottom===0,'Service closing pattern must reach the section boundary');
     await page.locator('.view.is-current .service-close--editorial').screenshot({path:path.join(out,'service-close-'+profile.name+'-'+route.replaceAll('/','')+'.png')});
    }
    const expected='https://showset.co.za'+(route==='/services/'?'/':route);
    if(metrics.h1!==1||metrics.overflow>2||metrics.canonical!==expected||errors.length)report.issues.push({profile:profile.name,route,metrics,errors});
    report.routes.push({profile:profile.name,route,...metrics});
    console.log('ROUTE '+JSON.stringify({profile:profile.name,route,lcp:Math.round(metrics.lcp),cls:metrics.cls,bytes:metrics.totalBytes,csp:metrics.csp.length,h1:metrics.h1}));
    if(profile.name==='desktop'){
     await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
     const violations=await page.evaluate(async()=>{
      const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},resultTypes:['violations']});
      return result.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary})).slice(0,12)}))
     });
     report.accessibility.push({route,violations});
     console.log('AXE '+JSON.stringify({route,violations:violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,targets:v.nodes.slice(0,3).map(n=>n.target)}))}));
    }
    if(route==='/'||route==='/our-studio/'||route==='/contact/'){
     // Keyboard focus and equivalent consent choices (no actual Google calls).
     const panel=page.getByRole('region',{name:'Your privacy.'});
     if(await panel.count()){
      await panel.getByRole('button',{name:'Decline',exact:true}).focus();
      assert(await panel.getByRole('button',{name:'Decline',exact:true}).evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Enter');
      assert.equal(await panel.count(),0);
     }
    }
   }catch(e){report.issues.push({profile:profile.name,route,error:String(e)});console.log('FAIL '+profile.name+' '+route+' '+String(e))}
   finally{await context.close()}
  }
 }finally{await browser.close()}
}
(async()=>{
 try{
  await security();
  for(const profile of [{name:'desktop',engine:chromium,options:{viewport:{width:1440,height:900}}},{name:'iphone',engine:webkit,options:{...devices['iPhone 13']}}])await browse(profile);
 }finally{fs.writeFileSync(path.join(out,'readiness.json'),JSON.stringify(report,null,2))}
 const csp=report.routes.flatMap(r=>r.csp.map(c=>({route:r.route,profile:r.profile,...c})));
 const axe=report.accessibility.flatMap(r=>r.violations.map(v=>({route:r.route,id:v.id,impact:v.impact,targets:v.nodes.slice(0,3).map(n=>n.target)})));
 console.log('LAUNCH_SUMMARY '+JSON.stringify({securityPassed:report.security.filter(x=>x.pass).length,securityTotal:report.security.length,routes:report.routes.length,accessibilityFindings:axe.length,critical:axe.filter(x=>x.impact==='critical').length,serious:axe.filter(x=>x.impact==='serious').length,cspFindings:csp.length,issues:report.issues}));
 console.log('CSP_SUMMARY '+JSON.stringify(csp.slice(0,30)));
 assert(report.security.every(x=>x.pass),'Launch security assertions failed');
 assert.equal(report.issues.length,0,'Public route assertions failed');
 assert.equal(axe.filter(x=>x.impact==='critical'||x.impact==='serious').length,0,'Serious or critical accessibility violations require remediation');
})().catch(e=>{console.error(e);process.exitCode=1});
