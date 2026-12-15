const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  const page=await context.newPage();
  let metaRequests=0,googleRequests=0;
  await context.route('**/api/analytics-config/',route=>route.fulfill({json:{measurementId:'G-TEST1234',pixelId:'2678459872671253'}}));
  await context.route('https://connect.facebook.net/**',route=>{metaRequests++;return route.fulfill({contentType:'application/javascript',body:''})});
  await context.route('https://www.facebook.com/**',route=>route.abort());
  await context.route('https://www.googletagmanager.com/**',route=>{googleRequests++;return route.fulfill({contentType:'application/javascript',body:''})});
  const panel=page.getByRole('region',{name:'Your privacy.'});
  const ready=()=>page.waitForSelector('[data-concept-ready="true"]');
  const open=()=>page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:open-cookie-preferences')));
  const commands=()=>page.evaluate(()=>Array.from(window.fbq?.queue||[],x=>Array.from(x)));
  const pageViews=async()=> (await commands()).filter(x=>x[0]==='trackSingle'&&x[1]==='2678459872671253'&&x[2]==='PageView');
  await page.goto(base+'/');await ready();await panel.waitFor();
  assert.equal(metaRequests,0);assert.equal(googleRequests,0);assert.equal(await page.evaluate(()=>typeof window.fbq),'undefined');
  await panel.getByRole('button',{name:'Decline',exact:true}).click();
  await page.reload();await ready();assert.equal(await panel.count(),0);assert.equal(metaRequests,0);
  // Old analytics-only permission must never silently activate Meta.
  await page.evaluate(()=>{localStorage.setItem('showset.analytics-consent.v1',JSON.stringify({choice:'granted',expires:Date.now()+60000}));localStorage.removeItem('showset.marketing-consent.v1')});
  await page.reload();await ready();await panel.waitFor();
  assert.equal(await panel.getByRole('checkbox').count(),0);
  assert.equal(await panel.getByRole('button').count(),2);
  assert.equal(metaRequests,0);
  assert.equal(await page.evaluate(()=>typeof window.fbq),'undefined');
  await panel.getByRole('button',{name:'Accept',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>['showset.analytics-consent.v1','showset.marketing-consent.v1'].map(key=>JSON.parse(localStorage.getItem(key)).choice)),['granted','granted']);
  await page.waitForFunction(()=>window.fbq?.queue?.some(x=>x[0]==='trackSingle'));
  assert.equal((await pageViews()).length,1);
  assert.equal((await commands()).filter(x=>x[0]==='init').length,1);
  assert((await commands()).some(x=>x[0]==='set'&&x[1]==='autoConfig'&&x[2]===false));
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:route-ready')));
  assert.equal((await pageViews()).length,1);
  await page.evaluate(()=>{history.pushState({},'','/our-work/');document.dispatchEvent(new CustomEvent('showset:route-ready'))});
  assert.equal((await pageViews()).length,2);
  await page.evaluate(()=>{document.dispatchEvent(new CustomEvent('showset:lead-accepted',{detail:{email:'fixture@example.com'}}))});
  assert.equal((await pageViews()).length,2);
  assert(!JSON.stringify(await commands()).includes('fixture@example.com'));
  await page.evaluate(()=>{document.cookie='_fbp=fixture; Path=/';document.cookie='_fbc=fixture; Path=/'});
  await open();await panel.getByRole('button',{name:'Decline',exact:true}).click();
  assert((await commands()).some(x=>x[0]==='consent'&&x[1]==='revoke'));
  assert.equal(await page.evaluate(()=>document.cookie.includes('_fbp=')||document.cookie.includes('_fbc=')),false);
  await page.evaluate(()=>{history.pushState({},'','/contact/');document.dispatchEvent(new CustomEvent('showset:route-ready'))});
  assert.equal((await pageViews()).length,2);
  await page.reload();await ready();assert.equal(await page.evaluate(()=>typeof window.fbq),'undefined');
  assert.deepEqual(await page.evaluate(()=>['showset.analytics-consent.v1','showset.marketing-consent.v1'].map(key=>JSON.parse(localStorage.getItem(key)).choice)),['denied','denied']);
  for(const width of [320,375,390,430,1440]){
   await page.setViewportSize({width,height:844});await open();await panel.waitFor();
   const layout=await panel.evaluate(el=>{const h=el.querySelector('h2'),p=el.querySelector('p'),a=p.querySelector('a'),range=document.createRange();range.selectNodeContents(a);return {heading:getComputedStyle(h).textAlign,copy:getComputedStyle(p).textAlign,linkLines:range.getClientRects().length,linkDisplay:getComputedStyle(a).display,overflow:el.scrollWidth>el.clientWidth+1}});
   assert.equal(layout.heading,width<=600?'center':'start' === layout.heading?'start':'left');
   assert.equal(layout.copy,width<=600?'center':'start' === layout.copy?'start':'left');
   assert.equal(layout.linkLines,1);assert.equal(layout.overflow,false);
   if(width<=600)assert.equal(layout.linkDisplay,'block');
   await panel.getByRole('button',{name:'Decline',exact:true}).click();
  }
  await context.close();
  console.log('PASS Meta Pixel consent isolation, legacy choice, one initialization, route PageView deduplication and withdrawal');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
