// Optional marketing measurement. No vendor code or requests before opt-in.
export function mountMetaPixel(){
 let granted=false,disposed=false,loading=false,initialized=false,id='',lastPage='',revision=0,script=null;
 const routes=new Set(['/','/services/','/events-experiences/','/creative-design/','/digital-marketing/','/content-production/','/our-studio/','/our-work/','/contact/','/privacy-policy/','/terms-and-conditions/','/work/the-amaze-ball/','/work/made-to-be-remembered/','/work/provault/']);
 const currentPage=()=>{const p=location.pathname.replace(/\/+$/,'')+'/';return routes.has(p)?p:''};
 const clearCookies=()=>{for(const name of ['_fbp','_fbc'])for(const domain of ['',location.hostname,'.showset.co.za'])document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax'+(domain?'; Domain='+domain:'')};
 const pageView=()=>{const path=currentPage();if(!granted||disposed||!initialized||!path||path===lastPage)return;lastPage=path;window.fbq('trackSingle',id,'PageView')};
 const enable=async()=>{
  if(loading||initialized||disposed||!granted||!currentPage())return;
  loading=true;const generation=revision;
  try{
   const response=await fetch('/api/analytics-config/',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)});
   if(!response.ok)return;
   const config=await response.json();
   if(disposed||!granted||generation!==revision||!/^\d{10,20}$/.test(config.pixelId||''))return;
   // This integration owns the sole pixel. Do not interfere with another implementation.
   if(window.fbq)return;
   id=config.pixelId;
   const queue=function(){if(queue.callMethod)queue.callMethod.apply(queue,arguments);else queue.queue.push(arguments)};
   queue.push=queue;queue.loaded=true;queue.version='2.0';queue.queue=[];
   window.fbq=window._fbq=queue;
   queue('consent','grant');queue('set','autoConfig',false,id);queue('init',id);
   initialized=true;
   script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';
   document.head.append(script);pageView();
  }catch{/* Marketing tools must not interrupt the website. */}
  finally{loading=false;if(!disposed&&granted&&!initialized&&revision!==generation)void enable()}
 };
 const consent=e=>{
  if(e.detail?.granted===true){
   if(granted)return;
   granted=true;revision++;
   if(initialized){window.fbq('consent','grant');pageView()}else void enable();
  }else if(e.detail?.granted===false){
   granted=false;revision++;lastPage='';
   if(initialized)window.fbq('consent','revoke');
   clearCookies();
  }
 };
 document.addEventListener('showset:marketing-consent',consent);
 document.addEventListener('showset:route-ready',pageView);
 return ()=>{disposed=true;granted=false;revision++;if(initialized)window.fbq('consent','revoke');script?.remove();document.removeEventListener('showset:marketing-consent',consent);document.removeEventListener('showset:route-ready',pageView)};
}
