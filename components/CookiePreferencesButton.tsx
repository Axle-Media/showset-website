"use client";
export default function CookiePreferencesButton(){
 return <button type="button" style={{font:"inherit",color:"inherit",background:"transparent",border:0,padding:0,textDecoration:"underline",textUnderlineOffset:3,cursor:"pointer"}} onClick={()=>document.dispatchEvent(new CustomEvent("showset:open-cookie-preferences"))}>Change cookie preferences</button>;
}
