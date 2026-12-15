"use client";
import {useEffect,useRef,useState} from "react";
import {mountAnalytics} from "@/lib/showset-analytics";
import {mountMetaPixel} from "@/lib/showset-meta-pixel";
import styles from "./ShowsetAnalytics.module.css";

const key="showset.analytics-consent.v1";
const marketingKey="showset.marketing-consent.v1";
const duration=180*24*60*60*1000;
const publicPaths=/^\/(?:$|services\/?$|events-experiences\/?$|creative-design\/?$|digital-marketing\/?$|content-production\/?$|our-studio\/?$|our-work\/?$|contact\/?$|privacy-policy\/?$|terms-and-conditions\/?$|work\/(?:the-amaze-ball|made-to-be-remembered|provault)\/?$)/;
type Choice="granted"|"denied";
function readChoice(storageKey:string):Choice|null{
 try{
  const record=JSON.parse(localStorage.getItem(storageKey)||"null");
  return record&&record.expires>Date.now()&&(record.choice==="granted"||record.choice==="denied")?record.choice:null;
 }catch{return null}
}
function clearAnalyticsCookies(){
 for(const entry of document.cookie.split(";")){
  const name=entry.split("=")[0].trim();
  if(!/^_ga(?:_|$)/.test(name))continue;
  for(const domain of ["",location.hostname,".showset.co.za"]){
   document.cookie=name+"=; Max-Age=0; Path=/; SameSite=Lax"+(domain?"; Domain="+domain:"");
  }
 }
}
const notify=(category:"analytics"|"marketing",choice:Choice)=>document.dispatchEvent(new CustomEvent("showset:"+category+"-consent",{detail:{granted:choice==="granted"}}));
export default function ShowsetAnalytics(){
 const [visible,setVisible]=useState(false);
 const panel=useRef<HTMLElement>(null);
 const returnFocus=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  if(!publicPaths.test(location.pathname))return;
  const dispose=mountAnalytics(),disposePixel=mountMetaPixel();
  const syncChoices=()=>{
   const a=readChoice(key),m=readChoice(marketingKey);
   notify("analytics",a||"denied");notify("marketing",m||"denied");
   if(a!=="granted")clearAnalyticsCookies();
   setVisible(!a||!m);
  };
  syncChoices();
  const open=()=>{
   returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   setVisible(true);
   requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>("button")?.focus());
  };
  const sync=(e:StorageEvent)=>{if(e.key===key||e.key===marketingKey||e.key===null)syncChoices()};
  document.addEventListener("showset:open-cookie-preferences",open);
  window.addEventListener("storage",sync);
  return ()=>{dispose();disposePixel();document.removeEventListener("showset:open-cookie-preferences",open);window.removeEventListener("storage",sync)};
 },[]);
 function choose(choice:Choice){
  try{
   const expires=Date.now()+duration;
   localStorage.setItem(key,JSON.stringify({choice,expires}));
   localStorage.setItem(marketingKey,JSON.stringify({choice,expires}));
  }catch{/* session choice still applies */}
  notify("analytics",choice);notify("marketing",choice);
  if(choice==="denied")clearAnalyticsCookies();
  setVisible(false);
  returnFocus.current?.focus({preventScroll:true});returnFocus.current=null;
 }
 if(!visible)return null;
 return <aside ref={panel} className={styles.panel} role="region" aria-labelledby="showset-cookie-heading" aria-describedby="showset-cookie-description">
  <h2 id="showset-cookie-heading" className={styles.heading}>Your privacy<span>.</span></h2>
  <p id="showset-cookie-description" className={styles.copy}>We use optional analytics cookies (Google Analytics) to improve our website and marketing cookies (Meta Pixel) to measure advertising. Accept enables both; Decline disables both. <a href="/privacy-policy/#cookies">Privacy policy.</a></p>
  <div className={styles.actions}>
   <button type="button" onClick={()=>choose("denied")}>Decline</button>
   <button type="button" onClick={()=>choose("granted")}>Accept</button>
  </div>
 </aside>;
}
