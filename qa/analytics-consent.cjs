const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  let configRequests=0,googleRequests=0;
  await page.route('**/api/analytics-config/',async route=>{configRequests++;await route.fulfill({json:{measurementId:'G-TEST1234'}})});
  await page.route('https://www.googletagmanager.com/**',async route=>{googleRequests++;await route.fulfill({contentType:'application/javascript',body:''})});
  await page.route('https://*.google-analytics.com/**',route=>route.abort());
  await page.goto(base+'/?private=fixture@example.com');
  await page.waitForSelector('[data-concept-ready="true"]');
  await page.waitForTimeout(250);
  assert.equal(configRequests,0);assert.equal(googleRequests,0);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:analytics-consent',{detail:{granted:true}})));
  await page.waitForFunction(()=>window.dataLayer?.some(x=>x[0]==='event'&&x[1]==='page_view'));
  await page.waitForFunction(()=>document.querySelector('script[src*="gtag/js"]'));
  const events=()=>page.evaluate(()=>window.dataLayer.filter(x=>x[0]==='event').map(x=>[x[1],x[2]]));
  assert.equal((await events()).filter(e=>e[0]==='page_view').length,1);
  assert.equal((await events())[0][1].page_location,'https://showset.co.za/');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:route-ready')));
  assert.equal((await events()).filter(e=>e[0]==='page_view').length,1);
  await page.evaluate(()=>{const link=document.createElement('a');link.href='https://wa.me/27000000000?text=private';link.addEventListener('click',e=>e.preventDefault());document.body.append(link);link.click();link.remove()});
  assert((await events()).some(e=>e[0]==='contact_click'&&e[1].contact_method==='whatsapp'));
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:lead-accepted',{detail:{email:'fixture@example.com',message:'private'}})));
  assert.equal((await events()).filter(e=>e[0]==='generate_lead').length,1);
  assert(!JSON.stringify(await events()).includes('fixture@example.com'));
  assert(!JSON.stringify(await events()).includes('27000000000'));
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:analytics-consent',{detail:{granted:false}})));
  const count=(await events()).length;
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:lead-accepted')));
  assert.equal((await events()).length,count);
  assert.equal(await page.evaluate(()=>window['ga-disable-G-TEST1234']),true);
  console.log('PASS analytics disabled before consent; manual page views deduplicated; contact and lead events contain no form data; withdrawal stops events');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
