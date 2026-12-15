/* JAMIA LIVE — homepage-only, no external dependencies. */
(()=>{"use strict";
if(document.getElementById("jl-live-bubble"))return;
const CONFIG="/jamia-live.json",KEY="jamia-live:v1",DELAY=12000,POLL=60000,MAX=100,STORY_DURATION=10000;
const now=()=>Date.now();
const started=now();
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{return {}}};
let memory=read(),seen=new Set(Array.isArray(memory.seen)?memory.seen:[]),handled=new Set(Array.isArray(memory.handled)?memory.handled:[]);
let position=memory.position||null;
function save(){try{localStorage.setItem(KEY,JSON.stringify({seen:[...seen].slice(-500),handled:[...handled].slice(-500),position}))}catch{}}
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
const viewer=document.createElement("dialog");viewer.id="jl-live-viewer";viewer.setAttribute("aria-labelledby","jl-live-title");
viewer.innerHTML='<div class="jl-live-shell"><div class="jl-live-head"><span class="jl-live-label">JAMIA LIVE</span><span class="jl-live-count" aria-live="polite"></span><button type="button" class="jl-live-control jl-live-play" aria-label="Pause story" aria-pressed="false">Ⅱ</button><button type="button" class="jl-live-control jl-live-close" aria-label="Close announcements">×</button></div><div class="jl-live-progress" aria-hidden="true"></div><div class="jl-live-stage"><button type="button" class="jl-live-control jl-live-prev" aria-label="Previous announcement">‹</button><div class="jl-live-content"><img class="jl-live-image" alt="" hidden><div class="jl-live-empty" hidden><span>JAMIA LIVE</span></div><h2 class="jl-live-title" id="jl-live-title"></h2><p class="jl-live-description"></p><a class="jl-live-link" hidden></a></div><button type="button" class="jl-live-control jl-live-next" aria-label="Next announcement">›</button></div><p class="jl-live-hint">Tap left or right · Swipe · Hold to pause</p></div>';
document.body.append(bubble,viewer);
const q=s=>viewer.querySelector(s),close=q(".jl-live-close"),prev=q(".jl-live-prev"),next=q(".jl-live-next"),image=q(".jl-live-image"),empty=q(".jl-live-empty"),title=q(".jl-live-title"),desc=q(".jl-live-description"),link=q(".jl-live-link"),count=q(".jl-live-count"),progress=q(".jl-live-progress"),hint=q(".jl-live-hint"),stage=q(".jl-live-stage"),play=q(".jl-live-play");
let active=[],raw={announcements:[]},index=0,autoTimer=0,autoDue=0,batchKey="",drag=null,blockClickUntil=0,priorFocus=null,fetching=false,loaded=false,manualBeforeLoad=false;
const isOpen=()=>viewer.open;
const unread=()=>active.filter(p=>!seen.has(p.id));
const eligible=()=>unread().filter(p=>!handled.has(p.id));
function ring(){const n=unread().length;bubble.dataset.unread=String(n>0);bubble.setAttribute("aria-label",n?"Jamia Live — "+n+" unread announcement"+(n===1?"":"s"):"Jamia Live announcements")}
function cancelAuto(){clearTimeout(autoTimer);autoTimer=0;autoDue=0;batchKey=""}
function suppressBatch(){for(const p of active)handled.add(p.id);save();cancelAuto()}
let storyTimer=0,storyElapsed=0,storyStarted=0,storyReady=false,storyBar=null,hold=false,userPaused=false,gesture=null;
function paintStory(){if(storyBar)storyBar.style.width=Math.min(100,100*(storyElapsed+(storyTimer?Math.max(0,now()-storyStarted):0))/STORY_DURATION)+"%"}
function stopStory(reset=false){if(storyTimer){storyElapsed+=Math.max(0,now()-storyStarted);clearTimeout(storyTimer);storyTimer=0}if(reset){storyElapsed=0;storyReady=false;storyBar=null}else paintStory()}
function startStory(){if(!isOpen()||!active[index]||!storyReady||hold||userPaused||document.hidden||storyTimer)return;storyStarted=now();storyTimer=setTimeout(tickStory,Math.min(50,Math.max(1,STORY_DURATION-storyElapsed)))}
function tickStory(){storyElapsed+=Math.max(0,now()-storyStarted);storyTimer=0;paintStory();if(!isOpen())return;if(storyElapsed>=STORY_DURATION){if(index<active.length-1)go(1);else closeViewer()}else startStory()}
function setPaused(value){userPaused=value;play.setAttribute("aria-pressed",String(value));play.setAttribute("aria-label",value?"Resume story":"Pause story");play.textContent=value?"▶":"Ⅱ";if(value)stopStory();else startStory()}
play.addEventListener("click",()=>setPaused(!userPaused));
function readyStory(){if(!isOpen()||!active[index]||storyReady)return;storyReady=true;startStory()}
function render(){
 stopStory(true);gesture=null;hold=false;
 const p=active[index];play.hidden=!p;image.hidden=true;image.removeAttribute("src");empty.hidden=!!p;prev.disabled=!p||index===0;next.disabled=!p;next.setAttribute("aria-label",p&&index===active.length-1?"Finish stories":"Next announcement");progress.replaceChildren();link.hidden=true;link.removeAttribute("href");
 if(!p){title.textContent=loaded?"No current announcements":"Checking announcements";desc.textContent=loaded?"New updates will appear here when published.":"Please check again shortly.";count.textContent="";hint.hidden=true;return}
 title.textContent=p.title;desc.textContent=p.description;image.alt=p.alt;image.hidden=false;count.textContent=(index+1)+" / "+active.length;hint.hidden=active.length<2;
 if(p.link){link.href=p.link;link.textContent=p.linkLabel;link.hidden=false}
 for(const [i,item] of active.entries()){const bar=document.createElement("span"),fill=document.createElement("i");bar.dataset.viewed=String(seen.has(item.id));bar.dataset.current=String(i===index);fill.style.width=i<index?"100%":"0%";if(i===index)storyBar=fill;bar.append(fill);progress.append(bar)}
 image.src=p.image;if(image.complete&&image.naturalWidth>0)onPosterLoaded();
 const upcoming=active[index+1];if(upcoming){const preload=new Image();preload.src=upcoming.image}
}
function onPosterLoaded(){const p=active[index];if(!isOpen()||!p||image.src!==p.image||!image.naturalWidth)return;seen.add(p.id);save();ring();readyStory()}
image.addEventListener("load",onPosterLoaded);
image.addEventListener("error",()=>{if(!isOpen()||!active[index])return;image.hidden=true;empty.hidden=false;readyStory()});
function otherOverlay(){return [...document.querySelectorAll("dialog[open]")].some(d=>d!==viewer)||!!document.querySelector("#nav.open")}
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
function afterClose(){stopStory(true);hold=false;gesture=null;bubble.setAttribute("aria-expanded","false");ring();if(priorFocus?.isConnected&&priorFocus!==document.body)priorFocus.focus({preventScroll:true});else bubble.focus({preventScroll:true})}
viewer.addEventListener("close",afterClose);
viewer.addEventListener("cancel",e=>{e.preventDefault();closeViewer()});
close.addEventListener("click",closeViewer);
function go(step){const i=index+step;if(i>=0&&i<active.length){index=i;render()}else if(step>0&&active.length)closeViewer()}
prev.addEventListener("click",()=>go(-1));next.addEventListener("click",()=>go(1));
viewer.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){e.preventDefault();go(-1)}if(e.key==="ArrowRight"){e.preventDefault();go(1)}if(e.key==="Escape"){e.preventDefault();closeViewer()}});
stage.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0||e.target.closest("button,a")||!active[index])return;gesture={x:e.clientX,y:e.clientY,id:e.pointerId,at:now()};hold=true;stopStory();try{stage.setPointerCapture(e.pointerId)}catch{}});
stage.addEventListener("pointerup",e=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;gesture=null;hold=false;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)go(dx<0?1:-1);else if(Math.hypot(dx,dy)<12&&now()-g.at<300){const r=stage.getBoundingClientRect();go(e.clientX<r.left+r.width/2?-1:1)}startStory()});
function cancelGesture(e){if(gesture&&gesture.id===e.pointerId){gesture=null;hold=false;startStory()}}
stage.addEventListener("pointercancel",cancelGesture);stage.addEventListener("lostpointercapture",cancelGesture);
function tryAuto(){autoTimer=0;if(!eligible().length){cancelAuto();return}if(document.hidden||isOpen()||otherOverlay()||drag){autoTimer=setTimeout(tryAuto,500);return}openViewer(false);if(!isOpen()&&eligible().length)autoTimer=setTimeout(tryAuto,1000)}
function schedule(initial=false){const ids=eligible().map(p=>p.id).join("|");if(!ids){cancelAuto();return}if(ids===batchKey&&autoTimer)return;clearTimeout(autoTimer);batchKey=ids;autoDue=initial?started+DELAY:now()+DELAY;autoTimer=setTimeout(tryAuto,Math.max(0,autoDue-now()))}
function refresh(initial=false){
 const current=active[index]?.id,previous=active.map(p=>p.id).join("|");active=normalize(raw);index=Math.max(0,active.findIndex(p=>p.id===current));ring();
 if(initial&&manualBeforeLoad){suppressBatch();manualBeforeLoad=false;}
 if(isOpen()){suppressBatch();if(previous!==active.map(p=>p.id).join("|")||initial)render();}
 schedule(initial);
}
async function fetchData(){if(fetching)return;fetching=true;try{const res=await fetch(CONFIG,{cache:"no-store",credentials:"same-origin"});if(!res.ok)throw Error("config unavailable");const data=await res.json();if(!Array.isArray(data?.announcements))throw Error("invalid config");const initial=!loaded;raw=data;loaded=true;refresh(initial);if(isOpen()&&!active.length)render()}catch{if(!loaded){loaded=true;if(isOpen())render()}}finally{fetching=false}}
function bounds(){const v=window.visualViewport,w=v?.width||document.documentElement.clientWidth,h=v?.height||window.innerHeight;return {left:(v?.offsetLeft||0)+8,top:(v?.offsetTop||0)+8,right:Math.max((v?.offsetLeft||0)+8,(v?.offsetLeft||0)+w-bubble.offsetWidth-8),bottom:Math.max((v?.offsetTop||0)+8,(v?.offsetTop||0)+h-bubble.offsetHeight-8)}}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function place(x,y){const b=bounds();bubble.style.right="auto";bubble.style.bottom="auto";bubble.style.left=clamp(x,b.left,b.right)+"px";bubble.style.top=clamp(y,b.top,b.bottom)+"px"}
function restore(){if(drag)return;const b=bounds();if(position&&Number.isFinite(position.x)&&Number.isFinite(position.y))place(b.left+clamp(position.x,0,1)*(b.right-b.left),b.top+clamp(position.y,0,1)*(b.bottom-b.top));else{bubble.style.left="";bubble.style.top="";bubble.style.right="";bubble.style.bottom=""}}
function storePosition(){const b=bounds(),r=bubble.getBoundingClientRect();position={x:clamp((r.left-b.left)/Math.max(1,b.right-b.left),0,1),y:clamp((r.top-b.top)/Math.max(1,b.bottom-b.top),0,1)};save()}
bubble.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;const r=bubble.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};try{bubble.setPointerCapture(e.pointerId)}catch{}});
bubble.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)drag.moved=true;if(drag.moved){bubble.dataset.dragging="true";place(drag.left+dx,drag.top+dy)}});
function finishDrag(e){if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;delete bubble.dataset.dragging;if(moved){storePosition();blockClickUntil=now()+350}}
bubble.addEventListener("pointerup",finishDrag);bubble.addEventListener("pointercancel",finishDrag);bubble.addEventListener("lostpointercapture",finishDrag);
bubble.addEventListener("click",e=>{if(now()<blockClickUntil&&e.detail!==0){e.preventDefault();return}openViewer(true)});
window.addEventListener("resize",restore,{passive:true});window.visualViewport?.addEventListener("resize",restore,{passive:true});window.visualViewport?.addEventListener("scroll",restore,{passive:true});
window.addEventListener("storage",e=>{if(e.key!==KEY)return;const m=read();for(const id of Array.isArray(m.seen)?m.seen:[])seen.add(id);for(const id of Array.isArray(m.handled)?m.handled:[])handled.add(id);ring();schedule()});
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopStory()}else{refresh();fetchData();startStory()}});
restore();fetchData();setInterval(()=>{refresh();fetchData()},POLL);
})();
