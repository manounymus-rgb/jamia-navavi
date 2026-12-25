/* JAMIA LIVE — homepage-only, no external dependencies. */
(()=>{"use strict";
if(document.getElementById("jl-live-bubble"))return;
const CONFIG="/api/cms?mode=latest",FALLBACK="/jamia-live.json",KEY="jamia-live:v1",DELAY=12000,POLL=60000,MAX=100,STORY_DURATION=10000;
const mobilePositionMedia=matchMedia("(max-width: 600px)");
function positionKey(){return mobilePositionMedia.matches?"jamia-live:mobile:v1":KEY;}
const now=()=>Date.now();
// Avoid redundant attribute mutations and style writes during scroll, drag and resize.
const setData=(el,key,value)=>{if(el.dataset[key]!==value)el.dataset[key]=value};
const setStyle=(el,key,value)=>{if(el.style[key]!==value)el.style[key]=value};
const setCustom=(el,key,value)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)};
const started=now();
const read=()=>{try{return JSON.parse(localStorage.getItem(positionKey())||"{}")||{}}catch{return {}}};
// Unread and auto-open state belong to this page visit, not persistent storage.
const seen=new Set(),handled=new Set();
let position=read().position||null;
function save(){try{localStorage.setItem(positionKey(),JSON.stringify({position}))}catch{}}
const safeURL=(value,localOnly=false)=>{try{if(typeof value!=="string"||!value.trim())return "";const u=new URL(value,location.origin);if(u.protocol!=="https:"&&u.protocol!=="http:")return "";if(localOnly&&u.origin!==location.origin)return "";return u.href}catch{return ""}};
function normalize(data,at=now()){
 const out=[],ids=new Set();
 for(const p of (Array.isArray(data?.announcements)?data.announcements:[]).slice(0,MAX)){
  if(!p||p.enabled!==true||typeof p.id!=="string"||!/^[a-zA-Z0-9._-]{1,120}$/.test(p.id)||ids.has(p.id)||typeof p.title!=="string"||!p.title.trim())continue;
  const start=p.publishAt?Date.parse(p.publishAt):-Infinity,end=p.expiresAt?Date.parse(p.expiresAt):Infinity;
  if(Number.isNaN(start)||Number.isNaN(end)||start>=end||at<start||at>=end)continue;
  const image=safeURL(p.image,true);if(!image)continue;
  ids.add(p.id);out.push({id:p.id,title:p.title.trim().slice(0,160),image,alt:String(p.alt||p.title).slice(0,500),description:String(p.description||"").slice(0,800),link:safeURL(p.link),linkLabel:String(p.linkLabel||"View details").slice(0,60),priority:Number.isFinite(p.priority)?p.priority:0,start,end});
 }
 return out.sort((a,b)=>b.priority-a.priority||b.start-a.start||a.id.localeCompare(b.id));
}
const bubble=document.createElement("button");
bubble.type="button";bubble.id="jl-live-bubble";bubble.setAttribute("aria-label","Jamia Live announcements");bubble.setAttribute("aria-haspopup","dialog");bubble.setAttribute("aria-controls","jl-live-viewer");bubble.setAttribute("aria-expanded","false");bubble.dataset.unread="false";
bubble.innerHTML='<span class="jl-live-face"><span class="jl-live-mark"><img src="/jamia-navbar-emblem.webp" alt="" draggable="false"></span></span>';
const viewer=document.createElement("dialog");viewer.id="jl-live-viewer";viewer.setAttribute("aria-label","Jamia Live announcements");
viewer.innerHTML='<div class="jl-live-shell"><div class="jl-live-head"><div class="jl-live-progress" aria-hidden="true"></div><button type="button" class="jl-live-close" aria-label="Close announcements"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="jl-live-stage" aria-label="Story. Tap left or right to navigate; hold to pause."><div class="jl-live-media"></div><div class="jl-live-status" role="status" hidden></div></div></div>';
document.body.append(bubble,viewer);
const q=s=>viewer.querySelector(s),close=q(".jl-live-close"),progress=q(".jl-live-progress"),stage=q(".jl-live-stage"),media=q(".jl-live-media"),status=q(".jl-live-status");
let active=[],raw={announcements:[]},index=0,autoTimer=0,autoDue=0,batchKey="",drag=null,blockClickUntil=0,priorFocus=null,fetching=false,loaded=false,manualBeforeLoad=false;
const isOpen=()=>viewer.open;
const unread=()=>active.filter(p=>!seen.has(p.id));
const eligible=()=>unread().filter(p=>!handled.has(p.id));
function ring(){const n=unread().length,label=n?"Jamia Live — "+n+" unread announcement"+(n===1?"":"s"):"Jamia Live announcements";setData(bubble,"unread",String(n>0));if(bubble.getAttribute("aria-label")!==label)bubble.setAttribute("aria-label",label)}
function cancelAuto(){clearTimeout(autoTimer);autoTimer=0;autoDue=0;batchKey=""}
function suppressBatch(){for(const p of active)handled.add(p.id);cancelAuto()}
let storyTimer=0,storyElapsed=0,storyStarted=0,storyReady=false,storyBar=null,hold=false,userPaused=false,gesture=null;
function paintStory(){if(storyBar)storyBar.style.width=Math.min(100,100*(storyElapsed+(storyTimer?Math.max(0,now()-storyStarted):0))/STORY_DURATION)+"%"}
function stopStory(reset=false){if(storyTimer){storyElapsed+=Math.max(0,now()-storyStarted);clearTimeout(storyTimer);storyTimer=0}if(reset){storyElapsed=0;storyReady=false;storyBar=null}else paintStory()}
function startStory(){if(!isOpen()||!active[index]||!storyReady||hold||userPaused||document.hidden||storyTimer)return;storyStarted=now();storyTimer=setTimeout(tickStory,Math.min(50,Math.max(1,STORY_DURATION-storyElapsed)))}
function tickStory(){storyElapsed+=Math.max(0,now()-storyStarted);storyTimer=0;paintStory();if(!isOpen())return;if(storyElapsed>=STORY_DURATION){if(index<active.length-1)go(1);else closeViewer()}else startStory()}
function setPaused(value){userPaused=value;if(value)stopStory();else startStory()}
function readyStory(){if(!isOpen()||!active[index]||storyReady)return;storyReady=true;startStory()}
// Keep decoded original posters ready before the viewer opens. Failed requests can retry.
const posterCache=new Map();
let renderToken=0,displayed=null;
function preload(p){
 const key=p.image;
 if(posterCache.has(key))return posterCache.get(key);
 const img=new Image();img.className="jl-live-image";img.alt=p.alt;img.draggable=false;img.decoding="async";
 const promise=new Promise((resolve,reject)=>{
  let settled=false;
  const timer=setTimeout(()=>finish(false),30000);
  function finish(ok){if(settled)return;settled=true;clearTimeout(timer);img.onload=null;img.onerror=null;ok?resolve(img):reject(new Error("Poster unavailable"))}
  async function loaded(){try{if(typeof img.decode==="function")await img.decode()}catch{}finish(img.naturalWidth>0)}
  img.onload=loaded;img.onerror=()=>finish(false);
  img.src=key;
  if(img.complete&&img.naturalWidth>0)loaded();
 });
 posterCache.set(key,promise);
 promise.catch(()=>{if(posterCache.get(key)===promise)posterCache.delete(key)});
 return promise;
}
function warmPosters(){for(const p of active)preload(p).catch(()=>{})}
function render(){
 stopStory(true);gesture=null;hold=false;
 const token=++renderToken,p=active[index];
 progress.replaceChildren();status.hidden=true;
 if(!p){media.replaceChildren();displayed=null;status.textContent=loaded?"No current announcements":"Loading…";status.hidden=false;return}
 for(const [i,item] of active.entries()){const bar=document.createElement("span"),fill=document.createElement("i");bar.dataset.current=String(i===index);fill.style.width=i<index?"100%":"0%";if(i===index)storyBar=fill;bar.append(fill);progress.append(bar)}
 status.textContent="Loading…";status.hidden=!!displayed;
 const current=()=>isOpen()&&token===renderToken&&active[index]?.id===p.id;
 async function show(){
  let img;
  try{img=await preload(p)}catch{
   if(!current())return;
   try{img=await preload(p)}catch{
    if(!current())return;
    media.replaceChildren();displayed=null;status.textContent="Unable to load poster. Tap to retry or swipe to continue.";status.hidden=false;status.dataset.error="true";return
   }
  }
  if(!current())return;
  img.alt=p.alt;
  if(displayed!==img){media.replaceChildren(img);displayed=img}
  status.hidden=true;delete status.dataset.error;
  seen.add(p.id);ring();readyStory();
 }
 delete status.dataset.error;
 show();
}
function otherOverlay(){return !!document.querySelector("dialog[open]:not(#jl-live-viewer),#nav.open")}
function openViewer(manual){
 if(isOpen())return;
 if(!manual&&(!eligible().length||otherOverlay()||document.hidden||drag))return;
 const first=manual?unread()[0]:eligible()[0];index=first?active.findIndex(p=>p.id===first.id):0;
 if(manual&&!loaded)manualBeforeLoad=true;
 priorFocus=document.activeElement;
 try{if(typeof viewer.showModal==="function")viewer.showModal();else viewer.setAttribute("open","")}catch{return}
 suppressBatch();bubble.setAttribute("aria-expanded","true");setPaused(false);render();close.focus({preventScroll:true});
}
function closeViewer(){if(!isOpen())return;stopStory(true);hold=false;gesture=null;if(typeof viewer.close==="function")viewer.close();else{viewer.removeAttribute("open");afterClose()}}
function afterClose(){renderToken++;media.replaceChildren();displayed=null;stopStory(true);hold=false;gesture=null;bubble.setAttribute("aria-expanded","false");ring();if(priorFocus?.isConnected&&priorFocus!==document.body)priorFocus.focus({preventScroll:true});else bubble.focus({preventScroll:true})}
viewer.addEventListener("close",afterClose);
viewer.addEventListener("cancel",e=>{e.preventDefault();closeViewer()});
close.addEventListener("click",closeViewer);
function go(step){const i=index+step;if(i>=0&&i<active.length){index=i;render()}else if(step>0&&active.length)closeViewer()}
viewer.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){e.preventDefault();go(-1)}if(e.key==="ArrowRight"){e.preventDefault();go(1)}if(e.key==="Escape"){e.preventDefault();closeViewer()}if(e.code==="Space"&&e.target!==close){e.preventDefault();setPaused(!userPaused)}});
stage.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0||e.target.closest("button,a")||!active[index])return;gesture={x:e.clientX,y:e.clientY,id:e.pointerId,at:now()};hold=true;stopStory();try{stage.setPointerCapture(e.pointerId)}catch{}});
stage.addEventListener("pointerup",e=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;gesture=null;hold=false;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)go(dx<0?1:-1);else if(Math.hypot(dx,dy)<12&&now()-g.at<300){if(status.dataset.error==="true")render();else{const r=stage.getBoundingClientRect();go(e.clientX<r.left+r.width/2?-1:1)}}startStory()});
function cancelGesture(e){if(gesture&&gesture.id===e.pointerId){gesture=null;hold=false;startStory()}}
stage.addEventListener("pointercancel",cancelGesture);stage.addEventListener("lostpointercapture",cancelGesture);
function tryAuto(){autoTimer=0;if(!eligible().length){cancelAuto();return}if(document.hidden||isOpen()||otherOverlay()||drag){autoTimer=setTimeout(tryAuto,500);return}openViewer(false);if(!isOpen()&&eligible().length)autoTimer=setTimeout(tryAuto,1000)}
function schedule(initial=false){const ids=eligible().map(p=>p.id).join("|");if(!ids){cancelAuto();return}if(ids===batchKey&&autoTimer)return;clearTimeout(autoTimer);batchKey=ids;autoDue=initial?started+DELAY:now()+DELAY;autoTimer=setTimeout(tryAuto,Math.max(0,autoDue-now()))}
function refresh(initial=false){
 const current=active[index]?.id,previous=active.map(p=>p.id).join("|");active=normalize(raw);index=Math.max(0,active.findIndex(p=>p.id===current));ring();warmPosters();
 if(initial&&manualBeforeLoad){suppressBatch();manualBeforeLoad=false;}
 if(isOpen()){suppressBatch();if(previous!==active.map(p=>p.id).join("|")||initial)render();}
 schedule(initial);
}
async function fetchData(){if(fetching)return;fetching=true;try{let res=await fetch(CONFIG,{cache:"no-store",credentials:"same-origin"});if(!res.ok)res=await fetch(FALLBACK,{cache:"no-store",credentials:"same-origin"});if(!res.ok)throw Error("config unavailable");const data=await res.json();if(!Array.isArray(data?.announcements))throw Error("invalid config");const initial=!loaded;raw=data;loaded=true;refresh(initial);if(isOpen()&&!active.length)render()}catch{if(!loaded){loaded=true;if(isOpen())render()}}finally{fetching=false}}
function bounds(){const v=window.visualViewport,w=v?.width||document.documentElement.clientWidth,h=v?.height||window.innerHeight;return {left:(v?.offsetLeft||0)+8,top:(v?.offsetTop||0)+8,right:Math.max((v?.offsetLeft||0)+8,(v?.offsetLeft||0)+w-bubble.offsetWidth-8),bottom:Math.max((v?.offsetTop||0)+8,(v?.offsetTop||0)+h-bubble.offsetHeight-8)}}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function place(x,y,b=bounds()){setStyle(bubble,"right","auto");setStyle(bubble,"bottom","auto");setStyle(bubble,"left",clamp(x,b.left,b.right)+"px");setStyle(bubble,"top",clamp(y,b.top,b.bottom)+"px")}
function restore(){if(drag)return;if(position&&Number.isFinite(position.x)&&Number.isFinite(position.y)){const b=bounds();place(b.left+clamp(position.x,0,1)*(b.right-b.left),b.top+clamp(position.y,0,1)*(b.bottom-b.top),b)}else{setStyle(bubble,"left","");setStyle(bubble,"top","");setStyle(bubble,"right","");setStyle(bubble,"bottom","")}}
function storePosition(side=""){const b=bounds(),r=bubble.getBoundingClientRect();position={x:clamp((r.left-b.left)/Math.max(1,b.right-b.left),0,1),y:clamp((r.top-b.top)/Math.max(1,b.bottom-b.top),0,1)};if(side)position.dock=side;save()}
bubble.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;const r=bubble.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};try{bubble.setPointerCapture(e.pointerId)}catch{}});
bubble.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)drag.moved=true;if(drag.moved){setData(bubble,"dragging","true");drag.rawLeft=drag.left+dx;place(drag.rawLeft,drag.top+dy)}});
function finishDrag(e){if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved,rawLeft=drag.rawLeft;drag=null;delete bubble.dataset.dragging;if(moved){const side=e.type==="pointerup"?manualEdgeFor(rawLeft):"";storePosition(side);blockClickUntil=now()+350;syncManualDock()}}
bubble.addEventListener("pointerup",finishDrag);bubble.addEventListener("pointercancel",finishDrag);bubble.addEventListener("lostpointercapture",finishDrag);
bubble.addEventListener("click",e=>{if(now()<blockClickUntil&&e.detail!==0){e.preventDefault();return}openViewer(true)});
window.addEventListener("resize",restore,{passive:true});window.visualViewport?.addEventListener("resize",restore,{passive:true});window.visualViewport?.addEventListener("scroll",restore,{passive:true});
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopStory()}else{refresh();fetchData();startStory()}});
restore();fetchData();setInterval(()=>{refresh();fetchData()},POLL);

// JAMIA LIVE — independent, viewport-aware discovery tooltip.
(()=>{
 const tip=document.createElement("div");
 tip.id="jl-live-tooltip";tip.setAttribute("role","tooltip");tip.textContent="Latest Updates";tip.dataset.visible="false";tip.dataset.side="left";
 document.body.append(tip);
 bubble.setAttribute("aria-describedby",tip.id);
 let intro=false,hover=false,keyboard=false,pressed=false,dismissed=false,introStart=0,introEnd=0;
 function positionTip(){
  const r=bubble.getBoundingClientRect(),v=window.visualViewport;
  const l=(v?.offsetLeft||0)+8,t=(v?.offsetTop||0)+8;
  const right=(v?.offsetLeft||0)+(v?.width||document.documentElement.clientWidth)-8,bottom=(v?.offsetTop||0)+(v?.height||window.innerHeight)-8;
  const w=tip.offsetWidth,h=tip.offsetHeight,gap=12;
  let x,y,side;
  if(r.left-l>=w+gap){side="left";x=r.left-w-gap;y=r.top+(r.height-h)/2}
  else if(right-r.right>=w+gap){side="right";x=r.right+gap;y=r.top+(r.height-h)/2}
  else if(r.top-t>=h+gap){side="above";x=r.left+(r.width-w)/2;y=r.top-h-gap}
  else{side="below";x=r.left+(r.width-w)/2;y=r.bottom+gap}
  setData(tip,"side",side);
  setStyle(tip,"left",clamp(x,l,Math.max(l,right-w))+"px");
  setStyle(tip,"top",clamp(y,t,Math.max(t,bottom-h))+"px");
  setCustom(tip,"--jl-tip-arrow",side==="left"||side==="right"?clamp(r.top+r.height/2-parseFloat(tip.style.top),8,Math.max(8,h-8))+"px":clamp(r.left+r.width/2-parseFloat(tip.style.left),8,Math.max(8,w-8))+"px");
 }
 function syncTip(){
  const show=(intro||hover||keyboard)&&!pressed&&!drag&&!dismissed&&!document.hidden&&!isOpen()&&!otherOverlay()&&(!bubble.dataset.edgeState||bubble.dataset.edgeState==="manual");
  if(show)positionTip();
  setData(tip,"visible",String(show));
 }
 function stopIntro(){clearTimeout(introStart);clearTimeout(introEnd);intro=false}
 introStart=setTimeout(()=>{
  if(document.hidden||isOpen()||otherOverlay()||pressed||drag||dismissed)return;
  intro=true;syncTip();
  introEnd=setTimeout(()=>{intro=false;syncTip()},4000);
 },3000);
 bubble.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen"){hover=true;dismissed=false;syncTip()}});
 bubble.addEventListener("pointerleave",()=>{hover=false;intro=false;syncTip()});
 bubble.addEventListener("focus",()=>{keyboard=bubble.matches(":focus-visible");if(keyboard)dismissed=false;syncTip()});
 bubble.addEventListener("blur",()=>{keyboard=false;syncTip()});
 bubble.addEventListener("pointerdown",()=>{pressed=true;hover=false;keyboard=false;stopIntro();syncTip()});
 function releaseTip(){pressed=false;syncTip()}
 for(const event of ["pointerup","pointercancel","lostpointercapture"])bubble.addEventListener(event,releaseTip);
 bubble.addEventListener("click",()=>{stopIntro();hover=false;keyboard=false;dismissed=true;syncTip()});
 bubble.addEventListener("keydown",e=>{if(e.key==="Escape"){stopIntro();dismissed=true;syncTip()}});
 const watch=new MutationObserver(()=>{
  if(isOpen()){stopIntro();hover=false;keyboard=false;dismissed=true}
  syncTip();
 });
 watch.observe(bubble,{attributes:true,attributeFilter:["style","data-dragging","data-edge-state"]});
 watch.observe(viewer,{attributes:true,attributeFilter:["open"]});
 window.addEventListener("resize",syncTip,{passive:true});
 window.visualViewport?.addEventListener("resize",syncTip,{passive:true});
 window.visualViewport?.addEventListener("scroll",syncTip,{passive:true});
 document.addEventListener("visibilitychange",syncTip);
})();

// JAMIA LIVE — separate, unboxed mouse-hover drag hint.
(()=>{
 const hint=document.createElement("span");
 hint.id="jl-live-drag-hint";hint.textContent="Drag to move";hint.setAttribute("aria-hidden","true");hint.dataset.visible="false";
 document.body.append(hint);
 let hovering=false,pressed=false;
 function syncHint(){
  const show=hovering&&!pressed&&!drag&&!document.hidden&&!isOpen()&&!otherOverlay()&&(!bubble.dataset.edgeState||bubble.dataset.edgeState==="manual");
  if(show){
   const r=bubble.getBoundingClientRect(),v=window.visualViewport;
   const left=(v?.offsetLeft||0)+4,top=(v?.offsetTop||0)+2;
   const right=(v?.offsetLeft||0)+(v?.width||document.documentElement.clientWidth)-4,bottom=(v?.offsetTop||0)+(v?.height||window.innerHeight)-2;
   const w=hint.offsetWidth,h=hint.offsetHeight,gap=4;
   // Prefer directly below; use above only if the bubble has been dragged to the bottom edge.
   const y=r.bottom+gap+h<=bottom?r.bottom+gap:r.top-gap-h;
   setStyle(hint,"left",clamp(r.left+(r.width-w)/2,left,Math.max(left,right-w))+"px");
   setStyle(hint,"top",clamp(y,top,Math.max(top,bottom-h))+"px");
  }
  setData(hint,"visible",String(show));
 }
 bubble.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen"){hovering=true;syncHint()}});
 bubble.addEventListener("pointerleave",()=>{hovering=false;syncHint()});
 bubble.addEventListener("pointerdown",()=>{pressed=true;hovering=false;syncHint()});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])bubble.addEventListener(event,()=>{pressed=false;syncHint()});
 bubble.addEventListener("click",()=>{hovering=false;syncHint()});
 const watch=new MutationObserver(()=>{if(isOpen())hovering=false;syncHint()});
 watch.observe(bubble,{attributes:true,attributeFilter:["style","data-dragging","data-edge-state"]});
 watch.observe(viewer,{attributes:true,attributeFilter:["open"]});
 window.addEventListener("resize",syncHint,{passive:true});
 window.visualViewport?.addEventListener("resize",syncHint,{passive:true});
 window.visualViewport?.addEventListener("scroll",syncHint,{passive:true});
 document.addEventListener("visibilitychange",syncHint);
})();

// JAMIA LIVE — automatic scroll docking and persistent manual edge docking.
// Only the manual drag choice is saved; temporary scrolling never changes it.
const EDGE_IDLE=800,EDGE_TRANSITION=360,EDGE_SNAP=12;
let edgeIdleTimer=0,edgeSettleTimer=0,edgeHolding=false;
function manualSide(){return position?.dock==="left"||position?.dock==="right"?position.dock:""}
function edgeViewport(){const v=window.visualViewport,left=v?.offsetLeft||0;return {left,right:left+(v?.width||document.documentElement.clientWidth)}}
function manualEdgeFor(rawLeft){
 if(!Number.isFinite(rawLeft))return "";
 const {left,right}=edgeViewport(),width=bubble.offsetWidth;
 // Snap when the actual drag reaches the outer 12px, not merely the temporary clamped position.
 const dl=rawLeft-left,dr=right-(rawLeft+width);
 return Math.min(dl,dr)<=EDGE_SNAP?(dl<=dr?"left":"right"):"";
}
function clearEdgeTimers(){clearTimeout(edgeIdleTimer);clearTimeout(edgeSettleTimer);edgeIdleTimer=edgeSettleTimer=0}
function instantEdgeOffset(x){
 bubble.dataset.edgeInstant="true";
 bubble.style.setProperty("--jl-edge-x",x+"px");
 void bubble.offsetWidth;
 delete bubble.dataset.edgeInstant;
}
function edgeOffset(side){
 const {left,right}=edgeViewport(),center=bubble.offsetLeft+bubble.offsetWidth/2;
 return (side==="left"?left:right)-center;
}
function finishEdgeReturn(){
 clearTimeout(edgeSettleTimer);edgeSettleTimer=0;
 delete bubble.dataset.edgeState;
 bubble.style.removeProperty("--jl-edge-x");
}
function syncManualDock(instant=false){
 clearEdgeTimers();
 const side=manualSide();
 if(!side){
  if(!bubble.dataset.edgeState)return;
  if(instant){instantEdgeOffset(0);finishEdgeReturn();return}
  setData(bubble,"edgeState","returning");
  setCustom(bubble,"--jl-edge-x","0px");
  edgeSettleTimer=setTimeout(finishEdgeReturn,EDGE_TRANSITION+40);
  return;
 }
 setData(bubble,"edgeState","manual");
 const offset=edgeOffset(side);
 if(instant)instantEdgeOffset(offset);else setCustom(bubble,"--jl-edge-x",offset+"px");
}
function dockForScroll(){
 const {left,right}=edgeViewport(),width=bubble.offsetWidth,center=bubble.offsetLeft+width/2;
 if(!width||right<=left)return;
 const side=manualSide()||(center-left<=right-center?"left":"right");
 // Edge-state CSS changes only the transform and hint visibility, not the bubble geometry.
 setData(bubble,"edgeState","docked");
 setCustom(bubble,"--jl-edge-x",((side==="left"?left:right)-center)+"px");
}
function onEdgeScroll(){
 if(drag||edgeHolding||document.hidden||isOpen()||otherOverlay()){if(!drag&&!edgeHolding)syncManualDock(true);return}
 clearEdgeTimers();dockForScroll();
 edgeIdleTimer=setTimeout(()=>syncManualDock(),EDGE_IDLE);
}
function repositionDock(){
 if(edgeHolding||drag)return;
 if(bubble.dataset.edgeState==="docked")dockForScroll();
 else if(manualSide())syncManualDock(true);
}
window.addEventListener("scroll",onEdgeScroll,{passive:true});
window.addEventListener("resize",repositionDock,{passive:true});
window.visualViewport?.addEventListener("resize",repositionDock,{passive:true});
window.visualViewport?.addEventListener("scroll",repositionDock,{passive:true});
// Freeze the visible half while pressed, preserving ordinary tap-to-open.
bubble.addEventListener("pointerdown",e=>{
 if(!e.isPrimary||e.button!==0||!bubble.dataset.edgeState)return;
 edgeHolding=true;clearEdgeTimers();
 instantEdgeOffset(bubble.getBoundingClientRect().left-bubble.offsetLeft);
},true);
// Let the existing drag handler move a full circle; no saved state changes until release.
bubble.addEventListener("pointermove",e=>{
 if(!edgeHolding||!drag||drag.id!==e.pointerId)return;
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){
  edgeHolding=false;clearEdgeTimers();instantEdgeOffset(0);finishEdgeReturn();
 }
},true);
function releaseEdge(){if(!edgeHolding)return;edgeHolding=false;syncManualDock()}
for(const name of ["pointerup","pointercancel","lostpointercapture"])bubble.addEventListener(name,releaseEdge);
const edgeWatch=new MutationObserver(()=>{if(isOpen()){edgeHolding=false;syncManualDock(true)}});
edgeWatch.observe(viewer,{attributes:true,attributeFilter:["open"]});
document.addEventListener("visibilitychange",()=>{if(document.hidden){edgeHolding=false;syncManualDock(true)}});
window.addEventListener("pagehide",()=>{edgeHolding=false;syncManualDock(true)});
syncManualDock(true);
function switchPositionLayout(){if(drag)return;position=read().position||null;restore();syncManualDock(true);}
if(mobilePositionMedia.addEventListener)mobilePositionMedia.addEventListener("change",switchPositionLayout);else if(mobilePositionMedia.addListener)mobilePositionMedia.addListener(switchPositionLayout);
})();
