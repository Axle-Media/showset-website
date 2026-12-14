// Browser acceptance: the homepage and Our Work always reflect each case study's hero.
const { chromium }=require(process.env.SHOWSET_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const base=process.env.SHOWSET_BASE_URL||'http://localhost:3001';
const checks=[];
const ck=(name,pass,details)=>{checks.push({name,pass:!!pass,details});console.log(pass?'PASS':'FAIL',name,details||'')};
const routes=['the-amaze-ball','made-to-be-remembered','provault'];
const pageUrl=id=>'/work/'+id+'/';
const width=1440;
(async()=>{
 const browser=await chromium.launch({channel:process.env.SHOWSET_PLAYWRIGHT_CHANNEL||'chrome',headless:true});
 try {
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const expected={};
  const media=require('../lib/concept-12/image-replacements.json');
  const samePhoto=(a,b)=>a===b||(media.find(x=>x.src===a)?.source===media.find(x=>x.src===b)?.source&&media.some(x=>x.src===a));
  for(const id of routes){
   await page.goto(base+pageUrl(id));
   await page.waitForSelector('[data-case-experience]');
   await page.locator('.case-opening-first img').evaluate(image=>image.decode());
   expected[id]=await page.locator('.case-opening-first img').getAttribute('src');
   ck(id+' opening photo loaded',await page.locator('.case-opening-first img').evaluate(i=>i.complete&&i.naturalWidth>0),expected[id]);
  }
  await page.goto(base+'/');
  await page.waitForSelector('[data-concept-ready="true"]');
  const cards=page.locator('#case-rail > [data-case-slide]');
  ck('Home has all 3 unique original cards',await cards.count()===3);
  const homeCopy={};
  for(const card of await cards.all()){
   const href=await card.getAttribute('href');
   homeCopy[href]={
    title:(await card.locator('h3').innerText()).replace(/\s+/g,' ').trim(),
    description:(await card.locator('.case-story p').innerText()).trim(),
   };
  }
  const elmboogText='A brand identity rooted in the land, brought to life across a brand guide, company profile, stationery and presentations.';
  ck('Elmboog Home description uses director-approved wording',
    homeCopy['/work/made-to-be-remembered/']?.description===elmboogText);
  ck('Every Home case CTA says View the project',
    await cards.locator('.case-slide-link').allTextContents().then(labels=>labels.every(x=>x.trim().startsWith('View the project'))));
  // These images are intentionally lazy-loaded; scroll to the rail before
  // checking the decoded asset instead of racing the browser's loader.
  await page.locator('#case-rail').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('#case-rail > [data-case-slide] img')].every(img=>img.complete&&img.naturalWidth>0),null,{timeout:10000});
  for(let i=0;i<routes.length;i++){
   const src=await cards.nth(i).locator('img').getAttribute('src');
   ck('Home featured photo matches '+routes[i],samePhoto(src,expected[routes[i]]),src);
   ck('Home image loads '+routes[i],await cards.nth(i).locator('img').evaluate(i=>i.complete&&i.naturalWidth>0));
   ck('Home card links to '+routes[i],(await cards.nth(i).getAttribute('href'))===pageUrl(routes[i]));
  }
  const gallery=page.locator('#case-rail');
  await gallery.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  ck('Home creates accessible circular gallery',await gallery.getAttribute('data-case-loop')==='true');
  ck('Home has no playback button',await page.locator('#case-carousel [data-case-gallery-motion-toggle], #case-carousel .case-home-motion-toggle').count()===0);
  // Ensure that scrolling the rail into view did not leave the browser's
  // pointer hovering over it. Hover intentionally suspends autoplay.
  await page.mouse.move(0,0);
  await page.waitForTimeout(1700);
  const start=await gallery.evaluate(el=>el.scrollLeft);
  await page.waitForTimeout(1800);
  const end=await gallery.evaluate(el=>el.scrollLeft);
  const diagnostic=await gallery.evaluate(el=>({
    viewport:el.clientWidth,scrollWidth:el.scrollWidth,loop:el.dataset.caseLoop,
    hovered:el.matches(':hover'),focused:el.contains(document.activeElement),
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    hidden:document.hidden,rect:(()=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()
  }));
  ck('Home gallery drifts continuously',end-start>15,{start,end,diagnostic});
  const box=await gallery.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
  const hovered=await gallery.evaluate(el=>el.scrollLeft);
  await page.waitForTimeout(750);
  ck('Autoplay pauses on hover',Math.abs((await gallery.evaluate(el=>el.scrollLeft))-hovered)<3);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.67,box.y+box.height*.5,{steps:12});
  await page.mouse.up();
  const afterDrag=await gallery.evaluate(el=>el.scrollLeft);
  ck('Home gallery supports full-distance mouse drag',Math.abs(afterDrag-hovered)>80,{hovered,afterDrag});
  ck('Drag did not accidentally navigate',new URL(page.url()).pathname==='/');
  await page.mouse.move(0,0);
  await page.waitForTimeout(100);
  const resumeStart=await gallery.evaluate(el=>el.scrollLeft);
  await page.waitForTimeout(950);
  const resumeEnd=await gallery.evaluate(el=>el.scrollLeft);
  ck('Home auto-scroll resumes promptly after mouse moves away',resumeEnd-resumeStart>12,{resumeStart,resumeEnd});
  // Exercise a real pointer click after drag and autoplay on whichever
  // equivalent link the visitor actually sees, including a repeated card.
  // The original may be outside the clipped carousel viewport.
  const target=await page.evaluate(href=>{
   const rail=document.querySelector('#case-rail'),rect=rail.getBoundingClientRect();
   const links=[...rail.querySelectorAll('a[href]')].filter(a=>a.getAttribute('href')===href);
   const visible=()=>links.map(a=>{const r=a.getBoundingClientRect();return {a,left:Math.max(r.left,rect.left),right:Math.min(r.right,rect.right),top:Math.max(r.top,rect.top),bottom:Math.min(r.bottom,rect.bottom)}}).filter(r=>r.right-r.left>40&&r.bottom-r.top>40).sort((a,b)=>(b.right-b.left)-(a.right-a.left))[0];
   let found=visible();
   if(!found){
    const original=links.find(a=>a.hasAttribute('data-case-slide'));
    if(!original)return null;
    rail.scrollLeft+=original.getBoundingClientRect().left-rect.left;
    found=visible();
   }
   if(!found)return null;
   return {x:(found.left+found.right)/2,y:(found.top+found.bottom)/2};
  },pageUrl('made-to-be-remembered'));
  ck('A visible Elmboog project link can be reached after dragging',!!target,target);
  if(!target)throw new Error('No visible target project');
  await page.mouse.move(target.x,target.y);
  await page.waitForTimeout(100);
  // Hover stops movement. Confirm hit-testing before clicking, not just href.
  const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('a[href]')?.getAttribute('href'),target);
  ck('Pointer targets the correct visible project',hit===pageUrl('made-to-be-remembered'),hit);
  if(hit!==pageUrl('made-to-be-remembered'))throw new Error('Carousel hit-test did not reach expected project');
  await page.mouse.click(target.x,target.y);
  await page.waitForURL(url=>url.pathname===pageUrl('made-to-be-remembered'));
  await page.waitForSelector('[data-case-experience]');
  ck('Homepage card retains project page transition',new URL(page.url()).pathname===pageUrl('made-to-be-remembered'));
  const quiet=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const quietPage=await quiet.newPage();
  await quietPage.goto(base+'/');
  await quietPage.waitForSelector('[data-concept-ready="true"]');
  const quietRail=quietPage.locator('#case-rail');
  await quietRail.scrollIntoViewIfNeeded();
  const rest=await quietRail.evaluate(el=>el.scrollLeft);
  await quietPage.waitForTimeout(900);
  ck('Reduced motion disables automatic gallery travel',Math.abs((await quietRail.evaluate(el=>el.scrollLeft))-rest)<3);
  await quiet.close();
  await page.goto(base+'/our-work/');
  await page.waitForSelector('.case-index-item');
  const work=page.locator('.case-index-item');
  ck('Our Work has all 3 cases',await work.count()===3);
  for(const card of await work.all()){
   const href=await card.getAttribute('href');
   const expected=homeCopy[href];
   if(!expected)continue;
   const title=(await card.locator('h2').innerText()).replace(/\s+/g,' ').trim();
   const description=(await card.locator('.case-index-info p').innerText()).trim();
   ck('Home headline matches Our Work for '+href,expected.title===title,{home:expected.title,work:title});
   ck('Home description matches Our Work for '+href,expected.description===description,{home:expected.description,work:description});
  }
  ck('Elmboog Our Work description uses director-approved wording',
    (await page.locator('.case-index-item[href="/work/made-to-be-remembered/"] .case-index-info p').innerText()).trim()===elmboogText);
  ck('Every Our Work case CTA says View the project',
    await work.locator('.work-feature-discover').allTextContents().then(labels=>labels.every(x=>x.trim().startsWith('View the project'))));
  for(let i=0;i<routes.length;i++){
   const src=await work.nth(i).locator('img').getAttribute('src');
   await work.nth(i).scrollIntoViewIfNeeded();
   await page.waitForFunction(index=>{const img=document.querySelectorAll('.case-index-item img')[index];return !!img&&img.complete&&img.naturalWidth>0},i,{timeout:10000});
   ck('Our Work featured photo matches '+routes[i],samePhoto(src,expected[routes[i]]),src);
   ck('Our Work image loads '+routes[i],await work.nth(i).locator('img').evaluate(i=>i.complete&&i.naturalWidth>0));
  }
  // Local Studio publish preview: modifying a case study's opening photo must
  // update both indices without editing their duplicated image fields.
  // Also exercise a future case study explicitly linked from each work section.
  const published=JSON.parse(fs.readFileSync('content/pages.json','utf8'));
  published['made-to-be-remembered'].caseExperience.openingImage='/media/cases/production-hero.webp';
  // Editing Our Work should update Home even when homepage's duplicated
  // titles and descriptions have not been manually touched.
  const editedWork=published['our-work'].sections.find(section=>section.type==='work');
  const editedElmboog=editedWork.items.find(item=>item.href==='/work/made-to-be-remembered/');
  editedElmboog.title='A fresh identity.\nRooted in nature.';
  editedElmboog.description='Updated in Our Work through SHOWSET Studio, reflected on Home automatically.';
  const next=structuredClone(published['made-to-be-remembered']);
  next.slug='future-creative-exploration';
  next.route='/work/future-creative-exploration/';
  next.title='Future creative exploration';
  // Fixtures must be newer than the actual published catalogue, not a fixed historic date.
  const latestPublished=Math.max(0,...Object.values(published).map(p=>Date.parse(p.publishedAt||'')).filter(Number.isFinite));
  next.publishedAt=new Date(latestPublished+86400000).toISOString();
  next.caseExperience.openingImage='/media/cases/identity-hero.webp';
  published[next.slug]=next;
  for(const index of [published.home,published['our-work']]){
   const section=index.sections.find(section=>section.type==='work');
   section.items.push({...structuredClone(section.items[0]),title:next.title,href:next.route,image:'/media/evening.webp'});
  }
  const preview=await browser.newContext({viewport:{width,height:900}});
  await preview.addInitScript(data=>localStorage.setItem('showset-preview-published-pages',JSON.stringify(data)),published);
  const previewPage=await preview.newPage();
  previewPage.on('pageerror',e=>errors.push(e.message));
  await previewPage.goto(base+'/');
  await previewPage.waitForSelector('[data-concept-ready="true"]');
  await previewPage.waitForFunction(()=>document.querySelectorAll('#case-rail > [data-case-slide]').length===4);
  const homePreview=previewPage.locator('#case-rail > [data-case-slide]');
  ck('Studio preview picks up a modified case opening image',await homePreview.nth(1).locator('img').getAttribute('src')==='/media/cases/production-hero.webp');
  ck('Future case uses its own opening image on Home',await homePreview.nth(3).locator('img').getAttribute('src')==='/media/cases/identity-hero.webp');
  ck('Future homepage card keeps its project name and period',(await homePreview.nth(3).getAttribute('aria-label'))===null&&(await homePreview.nth(3).locator('h3').textContent()).replace(/\s+/g,' ').includes(next.title.replace(/[.!?]$/,''))&&await homePreview.nth(3).locator('h3 .teal-dot').count()===1);
  ck('Studio Our Work headline propagates to Home',(await homePreview.nth(1).locator('h3').innerText()).replace(/\s+/g,' ').trim()==='A fresh identity. Rooted in nature.');
  ck('Studio Our Work description propagates to Home',(await homePreview.nth(1).locator('.case-story p').innerText()).trim()===editedElmboog.description);
  const editedHomeTitle=(await homePreview.nth(1).locator('h3').innerText()).replace(/\s+/g,' ').trim();
  await previewPage.goto(base+'/our-work/');
  await previewPage.waitForSelector('[data-concept-ready="true"]');
  await previewPage.waitForFunction(()=>document.querySelectorAll('.case-index-item').length===4);
  const workPreview=previewPage.locator('.case-index-item');
  ck('Newly added case leads Our Work',await workPreview.nth(0).getAttribute('href')==='/work/future-creative-exploration/');
  ck('Studio preview picks up modified opening image on Our Work',await workPreview.nth(2).locator('img').getAttribute('src')==='/media/cases/production-hero.webp');
  ck('Future case uses its own opening image on Our Work',await workPreview.nth(0).locator('img').getAttribute('src')==='/media/cases/identity-hero.webp');
  ck('Edited Our Work headline and Home remain identical in Studio preview',
   editedHomeTitle===(await workPreview.nth(2).locator('h2').innerText()).replace(/\s+/g,' ').trim());
  await preview.close();
  // Grow the published preview without inventing public projects. Confirm
  // the interactive six-at-a-time contract, newest-first dates and filtering.
  const expanded=structuredClone(published);
  for(let i=0;i<9;i++){
   const clone=structuredClone(published['made-to-be-remembered']);
   clone.slug='qa-new-story-'+i;
   clone.route='/work/'+clone.slug+'/';
   clone.title='QA new story '+i;
   clone.publishedAt=new Date(Date.parse(next.publishedAt)+86400000+i*1000).toISOString();
   clone.caseExperience={...clone.caseExperience,demo:false,tags:[i%2?'Digital':'Events']};
   expanded[clone.slug]=clone;
  }
  const expandedContext=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await expandedContext.addInitScript(data=>localStorage.setItem('showset-preview-published-pages',JSON.stringify(data)),expanded);
  const expandedPage=await expandedContext.newPage();
  await expandedPage.goto(base+'/our-work/');
  await expandedPage.waitForSelector('[data-concept-ready="true"]');
  await expandedPage.waitForFunction(()=>document.querySelectorAll('.work-portfolio-card').length===13);
  ck('Newest dated case is first in gallery',await expandedPage.locator('.work-portfolio-card').first().getAttribute('href')==='/work/qa-new-story-8/');
  ck('Only six visible before Load more',await expandedPage.locator('.work-portfolio-card:visible').count()===6);
  ck('Load more is offered when more than six match',await expandedPage.locator('[data-work-more]').isVisible());
  await expandedPage.locator('[data-work-more-button]').click();
  ck('Load more reveals six additional stories',await expandedPage.locator('.work-portfolio-card:visible').count()===12);
  await expandedPage.locator('[data-work-filter="Digital"]').click();
  ck('Digital tag filter shows only matching studies',await expandedPage.locator('.work-portfolio-card:visible').count()===Object.values(expanded).filter(p=>p.route.startsWith('/work/')&&p.caseExperience?.tags?.includes('Digital')).length &&
   await expandedPage.locator('.work-portfolio-card:visible').evaluateAll(nodes=>nodes.every(n=>n.dataset.workTags?.split('|').includes('Digital'))));
  ck('Filter change resets pagination and hides Load more',await expandedPage.locator('[data-work-more]').isHidden());
  await expandedPage.locator('[data-work-filter="all"]').click();
  ck('All category resets to newest six',await expandedPage.locator('.work-portfolio-card:visible').count()===6);
  await expandedContext.close();
  ck('No browser errors',!errors.length,errors);
  await context.close();
 }finally {
  await browser.close();
  fs.mkdirSync('qa-results',{recursive:true});
  fs.writeFileSync('qa-results/home-work-carousel.json',JSON.stringify(checks,null,2));
  if(checks.some(c=>!c.pass))process.exitCode=1;
 }
})().catch(err=>{console.error(err);process.exitCode=1});
