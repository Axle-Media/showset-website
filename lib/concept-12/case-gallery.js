// Circular, drag-driven gallery with gentle, visibility-aware autoplay.
// Clones remain presentation-only, and reduced-motion visitors see no autoplay.
export function mountCaseGallery(gallery,{thumbs,onOpen=()=>{},reduced=false,autoplay=true,speed=24,linkCards=false}) {
 if(!gallery)return ()=>{};
 const cleanups=[];
 const on=(target,event,fn,options)=>{target.addEventListener(event,fn,options);cleanups.push(()=>target.removeEventListener(event,fn,options))};
 let period=0,loop=false,drag=null,suppressClick=false,timer=0,animation=0,autoFrame=0,autoTime=0,signature='',disposed=false;
 let autoRemainder=0;
 let nativeScrolling=false,nativeTimer=0,cycleStart=0;
 const settleDelay=220;
 const copiesEachSide=2;
 let onScreen=false,pointerOver=false,hasFocus=false,keyboardIntent=false,interacting=false,pauseUntil=0;
 const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
 const mod=(value,size)=>((value%size)+size)%size;
 const stop=()=>{cancelAnimationFrame(animation);animation=0};
 // Advance gently only while users are actually looking at the carousel.
 // Respect hover, keyboard focus, dragging, lightbox, tab visibility and motion preferences.
 const cancelAuto=()=>{if(autoFrame)cancelAnimationFrame(autoFrame);autoFrame=0;autoTime=0;};
 const hold=(ms=2200)=>{pauseUntil=performance.now()+ms;};
 const tick=time=>{
   autoFrame=0;
   if(disposed||!loop||!onScreen||document.hidden||!autoplay||reduced||motionPreference.matches)return;
   const elapsed=autoTime?Math.min(time-autoTime,48):0;
   autoTime=time;
   if(!pointerOver&&!hasFocus&&!interacting&&!nativeScrolling&&!drag&&!animation&&
      !document.body.classList.contains('case-lightbox-open')&&time>=pauseUntil&&elapsed>0){
     // Retain subpixel travel: browsers may round scrollLeft at 24px/s.
     autoRemainder+=elapsed*(speed/1000);
     const pixels=Math.floor(autoRemainder);
     if(pixels>0){gallery.scrollLeft+=pixels;autoRemainder-=pixels;normalize();}
   }
   autoFrame=requestAnimationFrame(tick);
 };
 const startAuto=()=>{
   if(disposed||autoFrame||!loop||!onScreen||document.hidden||!autoplay||reduced||motionPreference.matches)return;
   autoTime=0;
   autoFrame=requestAnimationFrame(tick);
 };
 const refreshAuto=()=>{
   if(!loop||!onScreen||document.hidden||!autoplay||reduced||motionPreference.matches)cancelAuto();
   else startAuto();
 };
 const normalize=()=>{
  if(!loop||!period||interacting||nativeScrolling||drag)return;
  const x=gallery.scrollLeft;
  if(x>=cycleStart&&x<cycleStart+period)return;
  gallery.scrollLeft=cycleStart+mod(x-cycleStart,period);
 };
 // Never write scrollLeft during native swipe/trackpad momentum. Give the
 // browser spare repeated cards to coast through and rebase only at rest.
 const settleNative=()=>{
  clearTimeout(nativeTimer);
  if(interacting||disposed)return;
  nativeTimer=setTimeout(()=>{
   nativeScrolling=false;
   normalize();
   hold(2400);
  },settleDelay);
 };
 const beginNative=()=>{
  stop();nativeScrolling=true;hold(2400);settleNative();
 };
 const clone=(card,index)=>{
  // Portfolio originals are links, so their visual clones must also be
  // clickable links. They stay hidden from keyboard and assistive technology.
  const el=document.createElement(linkCards&&card.matches('a[href]')?'a':'div');
  el.className=card.className.replace(/\bis-active\b/g,'').trim()+' case-gallery-clone';
  el.dataset.caseSource=String(index);el.dataset.caseImageId=card.dataset.caseImageId;
  if(linkCards&&el.tagName==='A')el.setAttribute('href',card.getAttribute('href'));
  el.setAttribute('aria-hidden','true');el.setAttribute('tabindex','-1');
  el.innerHTML=card.innerHTML;
  el.querySelectorAll('img').forEach(img=>{img.loading='lazy';img.setAttribute('fetchpriority','low')});
  return el;
 };
 const rebuild=()=>{
  if(disposed)return;
  const gap=parseFloat(getComputedStyle(gallery).columnGap)||0;
  const nextSignature=[gallery.clientWidth,gap,...thumbs.map(el=>el.clientWidth)].join('|');
  if(signature===nextSignature)return;
  signature=nextSignature;stop();
  const phase=loop&&period?mod(gallery.scrollLeft-cycleStart,period)/period:0;
  gallery.querySelectorAll('.case-gallery-clone').forEach(el=>el.remove());
  // scrollLeft is in layout pixels; bounding rectangles include ancestor transforms.
  period=thumbs.reduce((sum,el)=>sum+el.offsetWidth+gap,0);
  loop=thumbs.length>1&&period>gallery.clientWidth+1;
  cycleStart=0;
  gallery.classList.toggle('is-looping',loop);gallery.dataset.caseLoop=String(loop);
  if(loop){
   const before=document.createDocumentFragment(),after=document.createDocumentFragment();
   for(let copy=0;copy<copiesEachSide;copy++){
    thumbs.forEach((el,i)=>{before.append(clone(el,i));after.append(clone(el,i))});
   }
   gallery.prepend(before);gallery.append(after);
   // The flex track can reflow when clones are inserted. Measure the actual
   // distance between equivalent cards in the finished DOM, not its pre-clone
   // estimate, so the initial position never clamps to the far end.
   const nextCycleStart=gallery.children[thumbs.length*(copiesEachSide+1)];
   const livePeriod=nextCycleStart?.offsetLeft-thumbs[0].offsetLeft;
   if(Number.isFinite(livePeriod)&&livePeriod>0)period=livePeriod;
   cycleStart=thumbs[0].offsetLeft-gallery.children[0].offsetLeft;
   if(!Number.isFinite(cycleStart)||cycleStart<=0)cycleStart=period*copiesEachSide;
   gallery.scrollLeft=cycleStart+phase*period;
  }else gallery.scrollLeft=0;
  refreshAuto();
 };
 rebuild();
 // Card widths may settle only after clones are inserted and fonts/styles load.
 // Observe originals too, so the loop period always matches the actual track.
 const observer=new ResizeObserver(rebuild);
 observer.observe(gallery);thumbs.forEach(card=>observer.observe(card));
 cleanups.push(()=>observer.disconnect());
 on(gallery,'scroll',()=>{
  if(nativeScrolling||interacting){settleNative();return;}
  normalize();
 },{passive:true});
 // A bounded observer avoids running frames for off-screen carousels.
 const visibilityObserver=new IntersectionObserver(entries=>{
   onScreen=entries.some(entry=>entry.isIntersecting&&entry.intersectionRatio>.05);
   refreshAuto();
 },{threshold:[0,.05,.25]});
 visibilityObserver.observe(gallery);
 cleanups.push(()=>visibilityObserver.disconnect());
 on(document,'visibilitychange',refreshAuto);
 on(window,'pagehide',cancelAuto);on(window,'pageshow',refreshAuto);
 const motionChanged=()=>refreshAuto();
 motionPreference.addEventListener('change',motionChanged);
 cleanups.push(()=>motionPreference.removeEventListener('change',motionChanged));
 // The hover state itself owns the pause: leaving the track must resume
 // without a lingering timer. Keep a separate pause for keyboard navigation.
 on(gallery,'pointerenter',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')pointerOver=true;});
 on(gallery,'pointerleave',e=>{
   if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
   pointerOver=false;if(!interacting&&!drag&&!nativeScrolling)pauseUntil=0;
 });
 on(document,'keydown',e=>{
   if(e.key==='Tab'||e.key==='ArrowRight'||e.key==='ArrowLeft')keyboardIntent=true;
 });
 on(gallery,'focusin',()=>{hasFocus=keyboardIntent;});
 on(gallery,'focusout',e=>{
   if(!gallery.contains(e.relatedTarget)){hasFocus=false;keyboardIntent=false;}
 });

 on(gallery,'wheel',beginNative,{passive:true});
 on(gallery,'touchstart',()=>{pointerOver=false;interacting=true;beginNative()},{passive:true});
 const finishTouch=()=>{interacting=false;settleNative()};
 on(gallery,'touchend',finishTouch,{passive:true});
 on(gallery,'touchcancel',finishTouch,{passive:true});
 // Linked cards are natively draggable; cancel HTML drag-and-drop so pointer
 // capture can continue across the full mouse gesture instead of the first few pixels.
 on(gallery,'dragstart',e=>e.preventDefault());
 on(gallery,'pointerdown',e=>{
  stop();
  // Mouse/touch focus must not leave a carousel stalled after hover ends.
  keyboardIntent=false;hasFocus=false;
  if(e.pointerType==='touch'||e.button!==0)return;
  clearTimeout(nativeTimer);nativeScrolling=false;
  // Do not rebase the track under a stationary pointer on pointerdown.
  // A visible repeated card may otherwise move away between down and up,
  // cancelling its native link click. Only wrap once dragging actually begins.
  drag={id:e.pointerId,x:e.clientX,lastX:e.clientX,moved:false};
 });
 on(gallery,'pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x;if(Math.abs(dx)>6)drag.moved=true;
  if(!drag.moved)return;
  if(!gallery.hasPointerCapture(e.pointerId))gallery.setPointerCapture(e.pointerId);
  gallery.classList.add('is-dragging');
  const target=gallery.scrollLeft+drag.lastX-e.clientX;
  drag.lastX=e.clientX;
  // Wrap the intended coordinate BEFORE assigning it, so a fast drag cannot
  // lose distance when the browser clamps scrollLeft at either end.
  gallery.scrollLeft=loop?cycleStart+mod(target-cycleStart,period):target;
 });
 const finish=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const moved=drag.moved;drag=null;gallery.classList.remove('is-dragging');
  if(gallery.hasPointerCapture(e.pointerId))gallery.releasePointerCapture(e.pointerId);
  if(moved){normalize();hold(2400);suppressClick=true;clearTimeout(timer);timer=setTimeout(()=>{suppressClick=false},120)}
 };
 on(gallery,'pointerup',finish);on(gallery,'pointercancel',finish);
 on(gallery,'click',e=>{
  const card=e.target.closest('[data-case-image],[data-case-source],[data-case-slide]');
  if(!card)return;
  if(suppressClick){e.preventDefault();e.stopPropagation();return}
  // On the homepage, original and cloned cards remain native links. Let
  // the application's existing route handler preserve its SVG transition.
  if(linkCards)return;
  onOpen(Number(card.dataset.caseImage??card.dataset.caseSource));
 });
 on(gallery,'keydown',e=>{
  if(e.target!==gallery||!['ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();stop();clearTimeout(nativeTimer);nativeScrolling=false;normalize();hold(2400);
  const gap=parseFloat(getComputedStyle(gallery).columnGap)||0;
  const distance=((thumbs[0]?.clientWidth||320)+gap)*(e.key==='ArrowRight'?1:-1);
  if(reduced){gallery.scrollLeft+=distance;normalize();return}
  let start=0,previous=0;
  const step=time=>{
   if(!start)start=time;
   const t=Math.min(1,(time-start)/360),position=(1-Math.pow(1-t,3))*distance;
   gallery.scrollLeft+=position-previous;previous=position;normalize();
   animation=t<1?requestAnimationFrame(step):0;
  };
  animation=requestAnimationFrame(step);
 });
 return ()=>{
  disposed=true;stop();cancelAuto();clearTimeout(timer);clearTimeout(nativeTimer);
  if(drag&&gallery.hasPointerCapture(drag.id))gallery.releasePointerCapture(drag.id);
  cleanups.reverse().forEach(fn=>fn());
  const phase=loop&&period?mod(gallery.scrollLeft-cycleStart,period):gallery.scrollLeft;
  gallery.querySelectorAll('.case-gallery-clone').forEach(el=>el.remove());
  gallery.classList.remove('is-looping','is-dragging');delete gallery.dataset.caseLoop;
  gallery.scrollLeft=phase;
 };
}

