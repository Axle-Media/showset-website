const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/api/analytics-config/',r=>r.fulfill({json:{measurementId:'G-TEST1234',pixelId:'2678459872671253'}}));
  await context.route('https://www.googletagmanager.com/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await context.route('https://connect.facebook.net/**',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await context.route('https://www.facebook.com/**',r=>r.abort());
  let accepted=false,posts=0;
  await context.route(/\/api\/contact\.php\/?$/,r=>{posts++;return r.fulfill({status:accepted?200:503,json:{ok:accepted,code:accepted?'accepted_for_delivery':'mail_transport_failed'}})});
  const page=await context.newPage();
  await page.goto(base+'/contact/');
  await page.waitForSelector('[data-concept-ready="true"]');
  await page.getByRole('button',{name:'Accept',exact:true}).click();
  await page.waitForFunction(()=>window.fbq?.queue?.some(x=>x[0]==='trackSingle')&&window.dataLayer?.some(x=>x[0]==='event'&&x[1]==='page_view'));
  const ga=()=>page.evaluate(()=>window.dataLayer.filter(x=>x[0]==='event').map(x=>Array.from(x)));
  const meta=()=>page.evaluate(()=>window.fbq.queue.map(x=>Array.from(x)));
  const gaCount=async name=>(await ga()).filter(x=>x[1]===name).length;
  const metaCount=async name=>(await meta()).filter(x=>/^trackSingle/.test(x[0])&&x[2]===name).length;
  assert.equal(await gaCount('page_view'),1);assert.equal(await metaCount('PageView'),1);
  const methods=[['mailto:','email'],['tel:','telephone'],['wa.me','whatsapp']];
  for(const [needle,method] of methods){
   const count=await page.evaluate(needle=>{
    const a=[...document.querySelectorAll('a[href]')].find(a=>a.getAttribute('href').includes(needle)&&!a.closest('[hidden],[inert]'));
    if(!a)return 0;a.addEventListener('click',e=>e.preventDefault(),{once:true});a.click();return 1;
   },needle);
   assert.equal(count,1,'Expected actual contact link '+method);
   assert((await ga()).some(x=>x[1]==='contact_click'&&x[2].contact_method===method));
   assert((await meta()).some(x=>x[2]==='Contact'&&x[3].contact_method===method));
  }
  assert.equal(await gaCount('contact_click'),3);assert.equal(await metaCount('Contact'),3);
  const form=page.locator('.view.is-current #contact-form');
  await form.locator('[name=name]').fill('Synthetic Test');
  await form.locator('[name=email]').fill('fixture@example.com');
  await form.locator('[name=message]').fill('Synthetic private enquiry');
  assert.equal(await gaCount('contact_form_start'),1);assert.equal(await metaCount('ContactFormStart'),1);
  await form.locator('.contact-submit').click();
  await page.waitForFunction(()=>document.querySelector('.view.is-current #form-result')?.textContent.includes('did not go through'));
  assert.equal(posts,1);assert.equal(await gaCount('generate_lead'),0);assert.equal(await metaCount('Lead'),0);
  accepted=true;
  await form.locator('.contact-submit').click();
  await page.waitForFunction(()=>document.querySelector('.view.is-current #form-result')?.textContent.includes('has been submitted'));
  assert.equal(posts,2);assert.equal(await gaCount('generate_lead'),1);assert.equal(await metaCount('Lead'),1);
  assert.equal(await gaCount('contact_form_start'),1);assert.equal(await metaCount('ContactFormStart'),1);
  assert(!JSON.stringify([await ga(),await meta()]).includes('fixture@example.com'));
  assert(!JSON.stringify([await ga(),await meta()]).includes('Synthetic private enquiry'));
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:open-cookie-preferences')));
  await page.getByRole('button',{name:'Decline',exact:true}).click();
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('showset:lead-accepted')));
  assert.equal(await gaCount('generate_lead'),1);assert.equal(await metaCount('Lead'),1);
  console.log('PASS both integrations: page view, three actual contact channels, one form start, failed submission excluded, successful submission counted once, no form contents, withdrawal respected');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
