(()=>{"use strict";const root=document.getElementById("campus"),old=document.getElementById("campus-facility-orbit");if(!root||!old||root.querySelector(".jf-showcase"))return;const data=[["Computer Laboratory","Dedicated digital learning facilities for technological skills, academic research and innovation.","<rect x='3' y='4' width='18' height='13' rx='2'/><path d='M8 21h8m-4-4v4'/>"],["Wi-Fi Connectivity","Internet connectivity supporting digital education and access to global knowledge resources.","<path d='M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0'/><circle cx='12' cy='20' r='.8'/>"],["Astronomical Observatory","Telescope-based facilities for celestial observation and practical astronomical studies.","<path d='m4 11 13-7 3 5-13 7zM9 15l3 2m0 0-5 5m5-5 5 5m-5-5v5M18 3l3 6'/>"],["Air-Conditioned Classrooms","Comfortable learning spaces that promote concentration and academic productivity.","<rect x='3' y='3' width='18' height='9' rx='2'/><path d='M6 8h12m-10 7c-3 3 1 4-1 7m5-7c-3 3 1 4-1 7m5-7c-3 3 1 4-1 7'/>"],["Smart Classrooms","Interactive smart boards and digital teaching tools for an enhanced learning experience.","<rect x='3' y='3' width='18' height='14' rx='2'/><path d='M8 21l4-4 4 4M7 12l4-4 3 3 4-4'/>"],["Dining Facilities","Organised dining services supporting students' daily nutritional needs.","<path d='M4 3v7a3 3 0 0 0 6 0V3M7 3v19m12-19c-3 3-4 7-4 10h4m0-10v19'/>"],["Academic Library","A dedicated knowledge centre supporting Islamic studies, academic learning and scholarly research.","<path d='M3 4h4v16H3zM9 4h4v16H9zm7 1 4-1 3 15-4 1zM3 8h4m2 8h4'/>"],["Residential Facilities","Comfortable student accommodation fostering discipline, independence and community living.","<path d='M3 18V6m18 12v-7a2 2 0 0 0-2-2H9v7M3 16h18m0 0v4M3 20v-4'/><rect x='4' y='8' width='5' height='6' rx='1'/>"],["Prayer Hall","A dedicated space for worship, spiritual reflection and religious development.","<path d='M5 21V11c0-4 5-6 7-9 2 3 7 5 7 9v10M3 21h18m-12 0v-6a3 3 0 0 1 6 0v6M2 21V9m20 12V9'/>"],["Seminar & Conference Hall","A dedicated venue for academic seminars, conferences, workshops and intellectual discussions.","<rect x='4' y='3' width='16' height='9' rx='1'/><path d='M8 7h8m-4 5v3m-9 6v-3h18v3'/><circle cx='6' cy='15' r='1'/><circle cx='18' cy='15' r='1'/>"],["Research & Resource Centre","An academic environment encouraging independent research, scholarly writing and innovation.","<path d='M3 4h8a3 3 0 0 1 3 3v13a4 4 0 0 0-4-2H3zM14 7a3 3 0 0 1 3-3h4v8M14 20a4 4 0 0 1 4-2'/><circle cx='19' cy='15' r='3'/><path d='m21 17 2 3'/>"],["Sports Facilities","Facilities promoting physical fitness, teamwork and overall student well-being.","<circle cx='12' cy='12' r='9'/><path d='M4 8c6 1 11 7 12 12M8 4c1 6 7 11 12 12M5 19 19 5'/>"],["Digital Media Studio","A creative space for multimedia production, digital content creation and media skills development.","<rect x='3' y='5' width='13' height='14' rx='2'/><path d='m16 10 5-3v10l-5-3M7 10l5 2-5 3z'/>"],["Student Mentoring","Personalised academic guidance, career development and student support.","<path d='m2 8 10-5 10 5-10 5zM6 10v6c3 4 9 4 12 0v-6m4-2v9'/>"],["Health & Hygiene","Essential facilities supporting student health, cleanliness and campus well-being.","<path d='M12 21 4 13a5 5 0 0 1 8-6 5 5 0 0 1 8 6zM7 12h3l2-3 2 6 2-3h2'/>"]];const images=["campus-bg-4.webp","facility-wifi.webp","facility-observatory.webp","campus-bg-3.webp","campus-bg-1.webp","facility-dining.webp","facility-library.webp","facility-residential.webp","facility-prayer.webp","facility-seminar.webp","facility-research.webp","facility-sports.webp","facility-studio.webp","facility-mentoring.webp","facility-health.webp"];const el=document.createElement("div");el.className="jf-showcase";el.setAttribute("role","region");el.setAttribute("aria-label","Campus facilities");el.innerHTML='<div class="jf-copy"><span class="jf-kicker">Campus Facilities</span><div aria-live="polite"><h2 class="jf-title"></h2><p class="jf-desc"></p></div><div class="jf-actions"><a href="/campus.html" class="jn-btn jf-next">Explore Facilities</a></div></div><div class="jf-right"><div class="jf-visual"><figure class="jf-figure"><img src="campus-bg-4.webp" alt="Computer Laboratory – representative image" loading="lazy" decoding="async"></figure><span class="jf-outline" aria-hidden="true"></span><span class="jf-caption">Representative image</span></div><div class="jf-nav"><button type="button" class="jf-arrow jf-prev" aria-label="Previous facility">‹</button><div class="jf-dots" aria-label="Select facility"></div><button type="button" class="jf-arrow jf-forward" aria-label="Next facility">›</button><span class="jf-count"></span></div></div>';let img=el.querySelector("img");const title=el.querySelector(".jf-title"),desc=el.querySelector(".jf-desc"),counter=el.querySelector(".jf-count"),dots=el.querySelector(".jf-dots");let index=0,requestedIndex=0,requestSerial=0;let manualUntil=0;let reschedule=()=>{};
const normalize=i=>(i+data.length)%data.length;
function manualShow(i){manualUntil=Date.now()+12000;requestSlide(i,false);reschedule();}
const buttons=data.map(([name],i)=>{const b=document.createElement("button");b.type="button";b.className="jf-dot";b.setAttribute("aria-label",name);b.addEventListener("click",()=>manualShow(i));dots.appendChild(b);return b});let copyMotion=[];
let photoLayers=[];
function clearPhotoLayers(){for(const layer of photoLayers)layer.remove();photoLayers=[];}
/* Load and decode before changing any visible content. Bound the warm cache to nearby slides. */
const prepared=new Map();
function prepare(i){
  i=normalize(i);
  if(prepared.has(i))return prepared.get(i);
  const pending=new Promise(resolve=>{
    const next=new Image();let settled=false,timer;
    const finish=ok=>{if(settled)return;settled=true;clearTimeout(timer);next.onload=next.onerror=null;resolve(ok&&next.naturalWidth?next:null)};
    next.decoding="async";next.onload=()=>{if(typeof next.decode==="function"){next.decode().then(()=>finish(true),()=>finish(next.complete&&next.naturalWidth>0))}else finish(true)};
    next.onerror=()=>finish(false);
    timer=setTimeout(()=>finish(next.complete&&next.naturalWidth>0),8000);
    next.src=images[i];
    if(next.complete&&next.naturalWidth)next.onload();
  });
  prepared.set(i,pending);
  pending.then(node=>{pending.readyImage=node;if(!node&&prepared.get(i)===pending)prepared.delete(i)});
  return pending;
}
function warmNearby(i){
  const nearby=[normalize(i+1),normalize(i+2),normalize(i-1)];
  for(const key of prepared.keys())if(!nearby.includes(key)&&key!==requestedIndex)prepared.delete(key);
  nearby.forEach(prepare);
}
function updateCopy(i){
  title.textContent=data[i][0];desc.textContent=data[i][1];
  counter.textContent=String(i+1).padStart(2,"0")+" / "+data.length;
  buttons.forEach((b,j)=>b.setAttribute("aria-current",String(j===i)));
}
function commitSlide(i,next){
  const previous=index,visual=el.querySelector(".jf-visual"),animate=!matchMedia("(prefers-reduced-motion: reduce)").matches;
  clearPhotoLayers();
  const oldImage=img,figure=oldImage.parentElement;
  next.alt=data[i][0]+" – representative image";
  next.removeAttribute("loading");next.removeAttribute("aria-hidden");next.className="";
  /* Install the actual decoded image, not a fresh src request. */
  figure.replaceChild(next,oldImage);img=next;
  if(animate&&oldImage.complete&&oldImage.naturalWidth&&typeof next.animate==="function"){
    oldImage.alt="";oldImage.setAttribute("aria-hidden","true");oldImage.classList.add("jf-fade-front");figure.appendChild(oldImage);
    const rear=document.createElement("span");rear.className="jf-fade-rear";rear.setAttribute("aria-hidden","true");
    rear.style.backgroundImage='url("'+images[previous]+'")';visual.insertBefore(rear,visual.firstChild);
    photoLayers=[oldImage,rear];
  }
  index=i;requestedIndex=i;
  visual.style.setProperty("--jf-backdrop-image",'url("'+images[i]+'")');
  updateCopy(i);
  copyMotion.forEach(a=>a.cancel());copyMotion=[];
  for(const layer of photoLayers){
    const animation=layer.animate([{opacity:1},{opacity:0}],{duration:650,easing:"ease",fill:"forwards"});
    animation.finished.then(()=>layer.remove(),()=>layer.remove());
  }
  if(animate)copyMotion=[title,desc].filter(node=>typeof node.animate==="function").map((node,j)=>node.animate([{opacity:0,transform:"translateY(16px)"},{opacity:1,transform:"translateY(0)"}],{duration:650,delay:j*80,easing:"ease",fill:"backwards"}));
  prepared.delete(i);warmNearby(i);
}
async function requestSlide(i,automatic){
  i=normalize(i);const token=++requestSerial;requestedIndex=i;
  if(i===index){warmNearby(i);reschedule();return;}
  const next=await prepare(i);
  if(token!==requestSerial)return;
  if(automatic&&!canAuto()){requestedIndex=index;reschedule();return;}
  if(!next){requestedIndex=index;reschedule();return;}
  commitSlide(i,next);reschedule();
}
el.querySelector(".jf-forward").addEventListener("click",()=>manualShow(requestedIndex+1));
el.querySelector(".jf-prev").addEventListener("click",()=>manualShow(requestedIndex-1));
dots.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();const target=normalize(requestedIndex+(e.key==="ArrowRight"?1:-1));manualShow(target);buttons[target].focus()}});
updateCopy(0);el.querySelector(".jf-visual").style.setProperty("--jf-backdrop-image",'url("'+images[0]+'")');
const stableCopy=title.parentElement;
const reserve=document.createDocumentFragment();
for(const [name,description] of data){
  const h=title.cloneNode(false),p=desc.cloneNode(false);
  h.textContent=name;p.textContent=description;
  for(const node of [h,p]){
    node.classList.add("jf-size-reserve");node.setAttribute("aria-hidden","true");node.inert=true;reserve.appendChild(node);
  }
}
const visibleCopy=document.createElement("div");
visibleCopy.className="jf-visible-copy";
stableCopy.insertBefore(visibleCopy,title);
visibleCopy.append(title,desc);
stableCopy.appendChild(reserve);
root.appendChild(el);root.classList.add("jf-home");
const copy=el.querySelector('.jf-copy');
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
/* Auto-play runs only while the facilities are visible. Manual navigation retains priority. */
let autoplayVisible=false,hovered=false,keyboardFocused=false,autoTimer=null;
let keyboardMode=false;
const liveCopy=title.parentElement.parentElement;
function syncLive(){
  const unavailable=motionQuery.matches||!("IntersectionObserver" in window);
  liveCopy.setAttribute("aria-live",unavailable||keyboardFocused?"polite":"off");
}
let autoDue=0,autoProbe=1,probeIndex=-1;
function stopAuto(){if(autoTimer!==null){clearTimeout(autoTimer);autoTimer=null;}autoDue=0;}
function canAuto(){return autoplayVisible&&!document.hidden&&!hovered&&!keyboardFocused&&!motionQuery.matches&&("IntersectionObserver" in window);}
/* Only commit a decoded slide on a timer tick; never let an outstanding load
   reset the autoplay clock or change text before its matching image is ready. */
function advanceAuto(){
  if(requestedIndex!==index)return;
  if(probeIndex!==index){probeIndex=index;autoProbe=1;}
  const candidates=Array.from(new Set([1,2,autoProbe,Math.min(data.length-1,autoProbe+1)].map(offset=>normalize(index+offset)))).filter(i=>i!==index);
  for(const i of candidates){
    const job=prepare(i);
    if(job.readyImage){requestSerial++;commitSlide(i,job.readyImage);autoProbe=1;return;}
  }
  /* If nearby images are unavailable, keep retrying them while probing
     farther ahead on subsequent ticks, with a bounded warm cache. */
  for(const key of prepared.keys())if(!candidates.includes(key)&&key!==requestedIndex)prepared.delete(key);
  autoProbe=autoProbe>=data.length-1?1:autoProbe+1;
}
reschedule=()=>{
  if(!canAuto()){stopAuto();return;}
  if(autoTimer!==null&&autoDue>=manualUntil)return;
  stopAuto();
  const now=Date.now();autoDue=Math.max(now+3000,manualUntil);
  autoTimer=setTimeout(()=>{
    autoTimer=null;autoDue=0;
    if(!canAuto())return;
    /* Schedule the next tick before rendering, independently of image loading. */
    reschedule();
    if(Date.now()>=manualUntil)advanceAuto();
  },Math.max(0,autoDue-now));
};
const autoNav=el.querySelector(".jf-nav");
autoNav.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"){hovered=true;reschedule();}});
autoNav.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"){hovered=false;reschedule();}});
el.addEventListener("pointerdown",()=>{keyboardMode=false;keyboardFocused=false;syncLive();reschedule();});
document.addEventListener("keydown",e=>{if(e.key==="Tab")keyboardMode=true;},true);
el.addEventListener("focusin",e=>{keyboardFocused=keyboardMode||e.target.matches(":focus-visible");syncLive();reschedule();});
el.addEventListener("focusout",e=>{if(!el.contains(e.relatedTarget)){keyboardFocused=false;syncLive();reschedule();}});
document.addEventListener("visibilitychange",reschedule);
if("IntersectionObserver" in window){
  const autoObserver=new IntersectionObserver(entries=>{for(const entry of entries){autoplayVisible=entry.isIntersecting&&entry.intersectionRatio>=.2;if(autoplayVisible)warmNearby(index);reschedule();}},{threshold:[0,.2]});
  autoObserver.observe(el);
}
function autoMotionChange(){if(motionQuery.matches)clearPhotoLayers();syncLive();reschedule();}
if(motionQuery.addEventListener)motionQuery.addEventListener("change",autoMotionChange);else if(motionQuery.addListener)motionQuery.addListener(autoMotionChange);
syncLive();reschedule();

let textObserver;
function setupTextReveal(){
  if(textObserver)textObserver.disconnect();
  copy.classList.remove('jf-copy-motion','jf-copy-visible');
  if(motionQuery.matches||!('IntersectionObserver' in window)){copyMotion.forEach(a=>a.cancel());return;}
  copy.classList.add('jf-copy-motion');
  const text=copy.querySelector('[aria-live]');
  textObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting&&entry.intersectionRatio>=.3)copy.classList.add('jf-copy-visible');
      else if(!entry.isIntersecting)copy.classList.remove('jf-copy-visible');
    }
  },{threshold:[0,.3],rootMargin:'0px 0px -8% 0px'});
  textObserver.observe(text);
}
setupTextReveal();
if(motionQuery.addEventListener)motionQuery.addEventListener('change',setupTextReveal);
else if(motionQuery.addListener)motionQuery.addListener(setupTextReveal);
})();