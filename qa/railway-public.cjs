// Public Railway release checks; does not send enquiries or alter site content.
const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pages=Object.values(require('../content/pages.json'));
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
const output='qa-results/railway-public';
fs.mkdirSync(output,{recursive:true});
const results=[];
const routes=[...pages.map(p=>p.route),'/privacy-policy/','/terms-and-conditions/'];
const cases=[
 {name:'desktop-chromium',browser:chromium,config:{viewport:{width:1440,height:900}}},
 {name:'mobile-webkit',browser:webkit,config:{...devices['iPhone 13']}},
];
async function inspect(browser,profile,route){
 const context=await browser.newContext({...profile.config,reducedMotion:'reduce'});
 await context.addInitScript(()=>{
  window.__showsetVitals={lcp:0,cls:0,longTasks:0};
  for(const type of ['largest-contentful-paint','layout-shift','longtask']){
   try{new PerformanceObserver(list=>{for(const e of list.getEntries()){
    if(type==='largest-contentful-paint')window.__showsetVitals.lcp=e.startTime;
    else if(type==='layout-shift'&&!e.hadRecentInput)window.__showsetVitals.cls+=e.value;
    else if(type==='longtask')window.__showsetVitals.longTasks++;
   }}).observe({type,buffered:true})}catch{}
  }
 });
 const page=await context.newPage(),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&/SHOWSET .*failed|SHOWSET .*disabled/.test(m.text()))errors.push(m.text())});
 page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)failed.push({url:r.url(),status:r.status()})});
 const result={profile:profile.name,route,checks:[],errors,failed};
 const check=(name,pass,detail)=>result.checks.push({name,pass:!!pass,detail});
 try{
  const response=await page.goto(base+route,{waitUntil:'load',timeout:30000});
  check('HTTP 200',response?.status()===200,response?.status());
  const legal=route==='/privacy-policy/'||route==='/terms-and-conditions/';
  if(!legal)await page.locator('.concept-12-root[data-concept-ready="true"]').waitFor({timeout:12000});
  await page.evaluate(()=>document.fonts?.ready);
  await page.waitForTimeout(350);
  // Inspect the actual response separately from the hydrated scene catalogue.
  const sourceHtml=await response.text();
  const initialSeo=await page.evaluate(html=>{
   const doc=new DOMParser().parseFromString(html,'text/html');
   const scope=doc.querySelector('.view.is-current')||doc.querySelector('main')||doc.body;
   return {
    uppercaseBrand:[doc.title,[...doc.body.querySelectorAll('h1,h2,h3,h4,p,a,button,label,li')].map(el=>el.textContent).join(' '),...Array.from(doc.querySelectorAll('meta[content],img[alt],[aria-label]'),el=>el.getAttribute('content')||el.getAttribute('alt')||el.getAttribute('aria-label')||'')].filter(value=>/\bSHOWSET\b/.test(value)),
    primaryHeadings:scope.querySelectorAll('h1').length,
    mainElements:doc.querySelector('#main')?.querySelectorAll('*').length??null,
    activeElements:scope.querySelectorAll('*').length,
    authoredBlocks:[...scope.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,summary,figcaption')].filter(el=>!el.closest('noscript,.dot-colour-reveal,.case-gallery-clone')).map(el=>el.textContent.replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase()).filter(Boolean),
    pageSchema:JSON.parse(doc.querySelector('#showset-page-schema')?.textContent||'null'),
    descriptions:[...doc.querySelectorAll('meta[name="description"]')].map(m=>m.content),
    snippetRules:[...doc.querySelectorAll('meta[name="robots"],meta[name="googlebot"]')].map(m=>m.content),
    logoLinks:[...doc.querySelectorAll('a.brand[href]')].map(a=>a.textContent.trim()),
    previewLoading:scope.querySelector('[data-service-visual="2"] img')?.getAttribute('loading')||null,
    publicText:[...scope.querySelectorAll('h1,h2,h3,p')].filter(el=>!el.closest('noscript')).map(el=>el.textContent.replace(/\s+/g,' ').trim()).filter(Boolean),
    emptyHeadings:[...scope.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h=>!h.textContent.trim()).map(h=>({id:h.id,tag:h.tagName,className:h.className})),
    missingAlt:[...scope.querySelectorAll('img:not([alt])')].map(i=>i.getAttribute('src')),
   };
  },sourceHtml);
  check('initial public brand casing',initialSeo.uppercaseBrand.length===0,initialSeo.uppercaseBrand.map(s=>s.slice(0,250)));
  check('initial HTML single primary heading',initialSeo.primaryHeadings===1,initialSeo.primaryHeadings);
  check('initial HTML no empty headings',initialSeo.emptyHeadings.length===0,initialSeo.emptyHeadings);
  check('initial HTML image alt attributes',initialSeo.missingAlt.length===0,initialSeo.missingAlt);
  const expected='https://showset.co.za'+(route==='/services/'?'/':route);
  // The legacy services alias retains its own authored metadata while canonicalising to home.
  const expectedPage=pages.find(p=>p.route===route);
  if(expectedPage){
   check('single concise initial description',initialSeo.descriptions.length===1&&initialSeo.descriptions[0]===expectedPage.seo.description,initialSeo.descriptions);
   check('descriptive logo link text',initialSeo.logoLinks.length>=2&&initialSeo.logoLinks.every(t=>t==='Showset home'),initialSeo.logoLinks);
   check('description preserved after hydration',await page.locator('meta[name="description"]').getAttribute('content')===expectedPage.seo.description);
  }
  const restrictions=[...initialSeo.snippetRules,response.headers()['x-robots-tag']||''];
  check('text snippets not restricted',!restrictions.some(s=>/\bnosnippet\b|\bmax-snippet\s*:\s*0\b/i.test(s)),restrictions);
  if(route==='/'||route==='/services/'){
   check('generated service preview lazy loaded in initial HTML',initialSeo.previewLoading==='lazy',initialSeo.previewLoading);
   check('generated service preview remains lazy after hydration',await page.locator('.view.is-current [data-service-visual="2"] img').getAttribute('loading')==='lazy');
   const width=await page.evaluate(s=>{const ctx=document.createElement('canvas').getContext('2d');ctx.font='14px Arial';return ctx.measureText(s).width},initialSeo.descriptions[0]);
   check('homepage snippet conservative pixel-width estimate',width<=920,width);
  }
  if(!legal){
   const graph=initialSeo.pageSchema?.['@graph']||[];
   const webPage=graph.find(n=>n['@id']===expected+'#webpage');
   check('initial HTML page entity matches canonical',webPage?.url===expected);
   const serviceRoutes=['/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'];
   const primary=serviceRoutes.includes(route)?expected+'#service':route.startsWith('/work/')?expected+'#project':['/','/services/','/our-studio/'].includes(route)||route==='/contact/'?'https://showset.co.za/#organisation':route==='/our-work/'?expected+'#portfolio':null;
   if(primary)check('initial HTML primary entity',webPage?.mainEntity?.['@id']===primary);
   if(serviceRoutes.includes(route)||route.startsWith('/work/'))check('primary entity defined in graph',graph.some(n=>n['@id']===primary));
   if(route==='/our-work/')check('portfolio entity references actual public case studies',graph.some(n=>n['@type']==='ItemList'&&n['@id']===expected+'#portfolio'&&n.itemListElement?.length===3));
   check('initial HTML has substantive authored text',initialSeo.publicText.join(' ').length>=100);
   if(['/','/our-studio/','/contact/',...serviceRoutes].includes(route))check('national and international reach visible in initial HTML',/South Africa/i.test(initialSeo.publicText.join(' '))&&/internationally/i.test(initialSeo.publicText.join(' ')));
   if(serviceRoutes.includes(route))check('service reach includes South Africa and worldwide',graph.some(n=>n['@type']==='Service'&&n.areaServed?.includes('Worldwide')&&n.areaServed.some(a=>a.name==='South Africa')));
  }
  const details=await page.evaluate(()=>{
   const current=document.querySelector('.view.is-current')||document.querySelector('main')||document.body;
   const visibleImages=[...current.querySelectorAll('img')].filter(i=>{const r=i.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight});
   const nav=performance.getEntriesByType('navigation')[0];
   return {
    mainElements:document.querySelector('#main')?.querySelectorAll('*').length??null,
    activeElements:current.querySelectorAll('*').length,
    inactiveElements:[...document.querySelectorAll('.view:not(.is-current)')].reduce((n,view)=>n+1+view.querySelectorAll('*').length,0),
    carouselClones:current.querySelectorAll('.case-gallery-clone').length,
    authoredBlocks:[...current.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,summary,figcaption')].filter(el=>!el.closest('noscript,.dot-colour-reveal,.case-gallery-clone')).map(el=>el.textContent.replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase()).filter(Boolean),
    uppercaseBrand:[document.title,...Array.from(document.querySelectorAll('h1,h2,h3,h4,p,a,button,label,li'),el=>el.textContent),...Array.from(document.querySelectorAll('meta[content],img[alt],[aria-label]'),el=>el.getAttribute('content')||el.getAttribute('alt')||el.getAttribute('aria-label')||'')].filter(value=>/\bSHOWSET\b/.test(value)),
    title:document.title,canonical:document.querySelector('link[rel="canonical"]')?.href,
    og:document.querySelector('meta[property="og:title"]')?.content,
    schema:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>JSON.parse(s.textContent)),
    visibleHeadings:[...current.querySelectorAll('h1')].filter(h=>h.getClientRects().length).length,
    documentH1Count:document.querySelectorAll('h1').length,
    inactiveH1:[...document.querySelectorAll('.view:not(.is-current) h1')].map(h=>({view:h.closest('.view').dataset.view,text:h.textContent.trim(),inert:h.closest('.view').hasAttribute('inert'),hidden:h.closest('.view').hasAttribute('hidden'),ariaHidden:h.closest('.view').getAttribute('aria-hidden')})),
    activeEmptyHeadings:[...current.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h=>!h.textContent.trim()&&!h.closest('[hidden],[aria-hidden="true"],[inert]')).map(h=>({tag:h.tagName,id:h.id,className:h.className})),
    missingAlt:[...document.querySelectorAll('img:not([alt])')].map(i=>({src:i.getAttribute('src'),view:i.closest('.view')?.dataset.view,className:i.className})),
    emptyAlt:[...document.querySelectorAll('img[alt=""]')].map(i=>({src:i.getAttribute('src'),view:i.closest('.view')?.dataset.view,className:i.className,decorative:!!i.closest('[aria-hidden="true"],[inert],[hidden]')})),
    width:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,
    brokenVisibleImages:visibleImages.filter(i=>i.complete&&!i.naturalWidth).map(i=>i.currentSrc||i.src),
    vitals:window.__showsetVitals,ttfb:nav?.responseStart,dcl:nav?.domContentLoadedEventEnd,
    resourceTransferBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)
   }
  });
  check('hydrated public brand casing',details.uppercaseBrand.length===0,details.uppercaseBrand.map(s=>s.slice(0,250)));
  check('canonical',details.canonical===expected,details.canonical);
  check('title and social metadata',!!details.title&&!!details.og);
  check('valid structured data',details.schema.length>=1);
  const org=details.schema.flatMap(s=>s['@graph']||[]).find(n=>n['@type']==='Organization');
  check('organisation retains Cape Town base and worldwide service reach',org?.address?.addressLocality==='Cape Town'&&org?.areaServed?.includes('Worldwide')&&org.areaServed.some(a=>a.name==='South Africa'));
  if(['/','/our-studio/','/our-work/','/contact/','/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'].includes(route))check('national and international metadata',await page.locator('meta[name="description"]').getAttribute('content').then(s=>/South Africa/i.test(s)&&/internationally/i.test(s)));
  check('visible primary heading',details.visibleHeadings===1,details.visibleHeadings);
  check('inactive primary headings excluded from accessibility tree',details.inactiveH1.every(h=>h.inert&&h.hidden&&h.ariaHidden==='true'),details.inactiveH1);
  check('active headings contain text',details.activeEmptyHeadings.length===0,details.activeEmptyHeadings);
  check('all rendered images have alt attributes',details.missingAlt.length===0,details.missingAlt);
  // Compare unique authored text rather than raw HTML bytes, which include
  // inactive route scenes, animation markup, and repeated carousel cards.
  // Report differences for investigation; this is not SEOptimer's algorithm.
  const initialBlocks=new Set(initialSeo.authoredBlocks),renderedBlocks=new Set(details.authoredBlocks);
  const renderedOnly=[...renderedBlocks].filter(s=>!initialBlocks.has(s));
  const initialOnly=[...initialBlocks].filter(s=>!renderedBlocks.has(s));
  const parity={initialBlocks:initialBlocks.size,renderedBlocks:renderedBlocks.size,sharedBlocks:initialBlocks.size-initialOnly.length,
   renderedOnly,initialOnly,initialMainElements:initialSeo.mainElements,renderedMainElements:details.mainElements,
   initialActiveElements:initialSeo.activeElements,renderedActiveElements:details.activeElements,inactiveElements:details.inactiveElements,carouselClones:details.carouselClones};
  console.log('CONTENT_PARITY '+JSON.stringify({profile:profile.name,route,...parity}));
  check('authored content parity before and after hydration',initialOnly.length===0&&renderedOnly.length===0,{initialOnly,renderedOnly});
  result.seo={parity,initial:initialSeo,rendered:{documentH1Count:details.documentH1Count,inactiveH1:details.inactiveH1,emptyAlt:details.emptyAlt,missingAlt:details.missingAlt,activeEmptyHeadings:details.activeEmptyHeadings}};
  check('no horizontal document overflow',details.width<=details.viewport+2,{width:details.width,viewport:details.viewport});
  check('no broken visible images',!details.brokenVisibleImages.length,details.brokenVisibleImages);
  result.metrics={...details.vitals,ttfb:details.ttfb,dcl:details.dcl,resourceTransferBytes:details.resourceTransferBytes};
  if(route==='/'||route==='/events-experiences/'||route==='/our-studio/'){
   await page.screenshot({path:output+'/'+profile.name+'-'+(route==='/'?'home':route.replace(/\//g,''))+'.png',animations:'disabled'});
  }
  if(route==='/'){
   // Check native in-page route transition and its synchronized metadata.
   const link=page.locator('.view.is-current a[href="/our-work/"]').first();
   if(await link.count()){
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await page.waitForFunction(()=>location.pathname==='/our-work/'&&document.querySelector('.view.is-current')?.dataset.view==='work',{timeout:12000});
    check('client navigation canonical',await page.locator('link[rel="canonical"]').getAttribute('href')==='https://showset.co.za/our-work/');
    check('client navigation page schema',await page.evaluate(()=>JSON.parse(document.querySelector('#showset-page-schema').textContent)['@graph'].some(node=>node['@type']==='CollectionPage'&&node.url==='https://showset.co.za/our-work/')));
    await page.goBack();
    await page.waitForFunction(()=>location.pathname==='/'&&document.querySelector('.view.is-current')?.dataset.view==='home',{timeout:12000});
    check('back navigation',true);
   }
  }
 }catch(e){result.checks.push({name:'browser execution',pass:false,detail:String(e)})}
 check('no browser exceptions',errors.length===0,errors);
 check('no failed local asset requests',failed.length===0,failed);
 await context.close();
 return result;
}
(async()=>{
 for(const profile of cases){
  const browser=await profile.browser.launch({headless:true});
  try{for(const route of routes){const result=await inspect(browser,profile,route);results.push(result);console.log(JSON.stringify(result))}}
  finally{await browser.close()}
 }
 const checks=results.flatMap(r=>r.checks);
 fs.writeFileSync(output+'/report.json',JSON.stringify({base,results,passed:checks.filter(c=>c.pass).length,total:checks.length},null,2));
 assert(checks.every(c=>c.pass),'Public browser acceptance failures: '+checks.filter(c=>!c.pass).length);
})().catch(error=>{console.error(error);process.exitCode=1});
