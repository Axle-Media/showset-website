"use client";
import {useEffect,useRef,useState} from "react";
import {mountAnalytics} from "@/lib/showset-analytics";
import styles from "./ShowsetAnalytics.module.css";

const key="showset.analytics-consent.v1";
const duration=180*24*60*60*1000;
const publicPaths=/^\/(?:$|services\/?$|events-experiences\/?$|creative-design\/?$|digital-marketing\/?$|content-production\/?$|our-studio\/?$|our-work\/?$|contact\/?$|privacy-policy\/?$|terms-and-conditions\/?$|work\/(?:the-amaze-ball|made-to-be-remembered|provault)\/?$)/;
type Choice="granted"|"denied";
function readChoice():Choice|null{
 try{
  const record=JSON.parse(localStorage.getItem(key)||"null");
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
export default function ShowsetAnalytics(){
 const [visible,setVisible]=useState(false);
 const panel=useRef<HTMLElement>(null);
 const returnFocus=useRef<HTMLElement|null>(null);
 const notify=(choice:Choice)=>document.dispatchEvent(new CustomEvent("showset:analytics-consent",{detail:{granted:choice==="granted"}}));
 useEffect(()=>{
  if(!publicPaths.test(location.pathname))return;
  const dispose=mountAnalytics();
  const initial=readChoice();
  if(initial==="granted")notify(initial);
  else if(initial==="denied")clearAnalyticsCookies();
  else setVisible(true);
  const open=()=>{
   returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   setVisible(true);
   requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>("button")?.focus());
  };
  const sync=(e:StorageEvent)=>{
   if(e.key!==key&&e.key!==null)return;
   const next=readChoice();
   notify(next||"denied");
   if(next!=="granted")clearAnalyticsCookies();
   setVisible(!next);
  };
  document.addEventListener("showset:open-cookie-preferences",open);
  window.addEventListener("storage",sync);
  return ()=>{dispose();document.removeEventListener("showset:open-cookie-preferences",open);window.removeEventListener("storage",sync)};
 },[]);
 function choose(choice:Choice){
  try{localStorage.setItem(key,JSON.stringify({choice,expires:Date.now()+duration}))}catch{/* session choice still applies */}
  notify(choice);
  if(choice==="denied")clearAnalyticsCookies();
  setVisible(false);
  returnFocus.current?.focus({preventScroll:true});
  returnFocus.current=null;
 }
 if(!visible)return null;
 return <aside ref={panel} className={styles.panel} role="region" aria-labelledby="showset-cookie-heading" aria-describedby="showset-cookie-description">
  <h2 id="showset-cookie-heading" className={styles.heading}>Your privacy<span>.</span></h2>
  <p id="showset-cookie-description" className={styles.copy}>We use optional analytics cookies to understand how our website is used and improve your experience. You can accept or decline. <a href="/privacy-policy/#cookies">Privacy policy</a>.</p>
  <div className={styles.actions}>
   <button type="button" onClick={()=>choose("denied")}>Decline</button>
   <button type="button" onClick={()=>choose("granted")}>Accept</button>
  </div>
 </aside>;
}
