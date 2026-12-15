// Analytics is deliberately opt-in, controlled by the SHOWSET consent panel.
// No cookies, Google requests or event queue before explicit consent.
export function mountAnalytics() {
 let disposed=false, granted=false, configured=false, id='', loading=null, lastPage='', previousPage='', generation=0, script=null;
 const origin='https://showset.co.za';
 const paths=new Set(['/','/events-experiences/','/creative-design/','/digital-marketing/','/content-production/','/our-studio/','/our-work/','/contact/','/privacy-policy/','/terms-and-conditions/','/work/the-amaze-ball/','/work/made-to-be-remembered/','/work/provault/']);
 const cleanPath=value=>{
  try{
   const u=new URL(value,location.origin);
   if(u.origin!==location.origin&&u.origin!==origin)return '';
   const path=u.pathname==='/'?'/':u.pathname.replace(/\/+$/,'')+'/';
   return path==='/services/'?'/':paths.has(path)?path:'';
  }catch{return ''}
 };
 const currentPage=()=>cleanPath(location.pathname);
 // Campaign values are an exact taxonomy, not arbitrary URL input. Only
 // allow these non-personal campaign labels; extend this list deliberately.
 const campaignTaxonomy={
  utm_source:['google','bing','facebook','instagram','linkedin','youtube','tiktok','newsletter','email','whatsapp','showset','axle-media'],
  utm_medium:['organic','social','paid-social','cpc','paid-search','email','referral','qr','display'],
  utm_campaign:['showset-launch','website-launch','brand-awareness','events','creative','digital','production','year-end','always-on']
 };
 const campaign=()=>{
  const query=new URLSearchParams(location.search),safe=new URLSearchParams();
  for(const [key,values] of Object.entries(campaignTaxonomy)){
   const value=query.get(key)?.toLowerCase();
   if(value&&values.includes(value))safe.set(key,value);
  }
  return safe;
 };
 // Keep only approved labels in memory until consent, never persist query data.
 const landingCampaign=campaign();
 const attribution=Object.fromEntries([['utm_source','campaign_source'],['utm_medium','campaign_medium'],['utm_campaign','campaign_name']].filter(([key])=>landingCampaign.has(key)).map(([key,field])=>[field,landingCampaign.get(key)]));
 const initialLocation=path=>origin+path+(landingCampaign.size?'?'+landingCampaign.toString():'');
 const pageType=p=>p.startsWith('/work/')?'case_study':p==='/our-work/'?'portfolio':p==='/contact/'?'contact':p==='/'?'home':['/events-experiences/','/creative-design/','/digital-marketing/','/content-production/'].includes(p)?'service':p==='/our-studio/'?'studio':'legal';
 const safeReferrer=()=>{try{const u=new URL(document.referrer);if(!['https:','http:'].includes(u.protocol))return '';const path=cleanPath(u.href);return path?origin+path:u.origin}catch{return ''}};
 function gtag(){window.dataLayer=window.dataLayer||[];window.dataLayer.push(arguments)}
 const pageView=()=>{
  if(!granted||!configured||disposed)return;
  const p=currentPage();
  if(!p||p===lastPage)return;
  const ref=previousPage?origin+previousPage:safeReferrer();
  const pageLocation=previousPage?origin+p:initialLocation(p);
  lastPage=p;previousPage=p;
  gtag('config',id,{update:true,send_page_view:false,page_location:pageLocation,page_referrer:ref,page_title:document.title});
  gtag('event','page_view',{send_to:id,page_location:pageLocation,page_referrer:ref,page_title:document.title,page_type:pageType(p)});
 };
 const event=(name,params={})=>{
  if(!granted||!configured||disposed)return;
  const p=currentPage();if(!p)return;
  gtag('event',name,{send_to:id,page_location:origin+p,page_type:pageType(p),...params});
 };
 const enable=async()=>{
  if(disposed||!granted||configured||loading)return;
  const revision=generation;
  loading=(async()=>{
   try{
    if(!currentPage())return;
   const response=await fetch('/api/analytics-config/',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)});
    if(!response.ok)return;
    const data=await response.json();
    if(disposed||!granted||revision!==generation||!/^G-[A-Z0-9]{4,20}$/.test(data.measurementId||''))return;
    id=data.measurementId;
    window['ga-disable-'+id]=false;
    gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:initialLocation(currentPage()),page_referrer:safeReferrer(),...attribution,cookie_flags:'SameSite=Lax;Secure'});
    configured=true;
    script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);
    document.head.append(script);
    pageView();
   }catch{/* Analytics must never interrupt the site. */}
  })();
  try{await loading}finally{loading=null;if(granted&&!configured&&revision!==generation)void enable()}
 };
 const consent=e=>{
  if(e.detail?.granted===true){
   if(granted){if(!configured)void enable();return}
   granted=true;generation++;
   if(configured){window['ga-disable-'+id]=false;gtag('consent','update',{analytics_storage:'granted'});pageView()}
   else void enable();
  }else if(e.detail?.granted===false){
   granted=false;generation++;lastPage='';previousPage='';
   if(id){window['ga-disable-'+id]=true;gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})}
  }
 };
 const clicked=e=>{
  if(!(e.target instanceof Element)||!granted||!configured)return;
  if(e.target.closest('[data-case-image],[data-case-gallery] button')){event('case_gallery_interaction');return}
  const a=e.target.closest('a[href]');
  if(a){
   const href=a.getAttribute('href')||'';
   if(/^mailto:/i.test(href)){event('contact_click',{contact_method:'email'});return}
   if(/^tel:/i.test(href)){event('contact_click',{contact_method:'telephone'});return}
   try{
    const u=new URL(href,location.origin);
    if(u.protocol==='whatsapp:'||['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(u.hostname)){event('contact_click',{contact_method:'whatsapp'});return}
    const p=cleanPath(u.href);
    if(p.startsWith('/work/'))event('case_study_click',{destination_path:p});
    else if(pageType(p)==='service')event('service_click',{destination_path:p});
    else if(p==='/contact/')event('contact_page_click');
   }catch{}
  }else if(e.target.closest('[data-work-more-button]'))event('portfolio_load_more');

 };
 const lead=()=>event('generate_lead',{lead_source:'website_contact_form'});
 const formStart=()=>event('contact_form_start',{form_id:'contact-form'});
 document.addEventListener('showset:analytics-consent',consent);
 document.addEventListener('showset:route-ready',pageView);
 document.addEventListener('showset:lead-accepted',lead);
 document.addEventListener('showset:form-start',formStart);
 document.addEventListener('click',clicked,true);
 return ()=>{
  disposed=true;granted=false;generation++;
  if(id)window['ga-disable-'+id]=true;
  script?.remove();
  document.removeEventListener('showset:analytics-consent',consent);
  document.removeEventListener('showset:route-ready',pageView);
  document.removeEventListener('showset:lead-accepted',lead);
  document.removeEventListener('showset:form-start',formStart);
  document.removeEventListener('click',clicked,true);
 };
}
