(function(){'use strict';var doc=document,root=doc.documentElement,modal=doc.getElementById('modal'),body=doc.getElementById('modalbody'),nav=doc.getElementById('nav'),menu=doc.getElementById('menu'),search=doc.getElementById('search');var isPage=doc.body.classList.contains('jn-subpage');var entries={about:['About Jamia','Preserving classical Islamic scholarship while fostering intellectual growth, ethical leadership and contemporary skills. Institutional history, leadership and recognition records await editorial approval.'],hifz:['Hifzul Qur’an','Guided Qur’an memorisation, Tajweed, recitation and systematic revision. Duration, eligibility and syllabus await approval.'],doura:['Doura','Intensive Qur’anic revision, fluency development and recitation practice. Duration and eligibility await approval.'],jazari:['Jazari','Specialised study of Tajweed, pronunciation and Qur’anic recitation sciences. Duration and eligibility await approval.'],navavi:['Navavi','Advanced Islamic studies covering Qur’an, Hadith, Fiqh, Aqeedah, Arabic and classical scholarship. Approved curriculum and award status will be added.'],campus:['Campus facilities','Classrooms, library, student accommodation and other facilities will be described after verification and receipt of approved photography.'],global:['Global engagement','Academic dialogue, research cooperation and international programmes. Active partnerships will be listed only after institutional approval.'],nexus:['NEXUS IGNITE','A student innovation initiative. Verified project entries and images will be added.'],website:['Jamia website challenge','A student-led institutional website design and development challenge.'],projects:['Student projects','Approved project descriptions, screenshots and demonstrations will appear here.'],convocation:['Convocation archive','The 2025 anniversary and convocation archive is in preparation. Dates, graduate records and photographs await approval.'],tibyan:['TIBYAN International Hifz Competition','Archive entry in preparation; verified dates and photographs will be added.'],seminar:['Nukhbat al-Fikar seminar','Archive entry in preparation; verified details will be added.'],alumni:['Alumni','Approved graduate profiles and stories will be added with appropriate consent.']};entries.ihya=['Ihya Al-Turath','Archive entry in preparation; verified dates and details will be added.'];function display(title,desc,img){if(!modal||!body)return;body.textContent='';var h=doc.createElement('h2');h.textContent=title;body.appendChild(h);if(desc){var p=doc.createElement('p');p.textContent=desc;body.appendChild(p)}if(img){var im=doc.createElement('img');im.src=img;im.alt=title;body.appendChild(im)}if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','')}function close(){if(!modal)return;if(typeof modal.close==='function')modal.close();else modal.removeAttribute('open')}
if(isPage){if(menu&&nav)menu.addEventListener('click',function(){var open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});if(nav)nav.addEventListener('click',function(e){if(e.target.closest('a')){nav.classList.remove('open');if(menu)menu.setAttribute('aria-expanded','false')}});if(modal){var cb=modal.querySelector('.close');if(cb)cb.addEventListener('click',close);modal.addEventListener('click',function(e){if(e.target===modal)close()})}if(search)search.addEventListener('click',function(){display('Search Jamia');var inp=doc.createElement('input');inp.type='search';inp.className='query';inp.placeholder='Search pages';inp.setAttribute('aria-label','Search pages');var res=doc.createElement('div');res.className='results';body.appendChild(inp);body.appendChild(res);var links=nav?Array.from(nav.querySelectorAll('a')):[];function update(){res.textContent='';links.filter(function(a){return a.textContent.toLowerCase().includes(inp.value.toLowerCase())}).forEach(function(a){var x=a.cloneNode(true);res.appendChild(x)});if(!res.children.length)res.textContent='No matching pages.'}inp.addEventListener('input',update);update();inp.focus()});doc.querySelectorAll('[data-info]').forEach(function(b){b.addEventListener('click',function(){var a=entries[b.dataset.info];if(a)display(a[0],a[1])})})}
doc.querySelectorAll('[data-gallery-filter]').forEach(function(b){b.addEventListener('click',function(){var c=b.dataset.galleryFilter;doc.querySelectorAll('[data-gallery-filter]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});doc.querySelectorAll('[data-gallery-category]').forEach(function(x){x.hidden=c!=='All'&&x.dataset.galleryCategory!==c})})});doc.querySelectorAll('[data-image]').forEach(function(b){b.addEventListener('click',function(){display(b.dataset.caption,'',b.dataset.image)})});
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){var targets=Array.from(doc.querySelectorAll('.jn-reveal'));if(targets.length){root.classList.add('jn-motion');var ob=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('jn-shown');ob.unobserve(e.target)}})},{threshold:.06});targets.forEach(function(x){ob.observe(x)})}}})();
/* Courses navigation: reuse the approved homepage section on all pages. */
(function(){
  var path=window.location.pathname;
  if(path==="/courses.html"||path==="/courses"||path==="/courses/"){window.location.replace("/#academics");return;}
  var home=path==="/"||path==="/index.html";
  var links=document.querySelectorAll('a[href="/courses.html"]');
  for(var i=0;i<links.length;i++)links[i].setAttribute("href",home?"#academics":"/#academics");
})();

/* Exclusive main-navigation dropdowns; preserve native disclosure and keyboard behavior. */
(function(){
  var nav=document.getElementById("nav");
  if(!nav)return;
  var menu=document.getElementById("menu");
  var groups=nav.querySelectorAll("details");
  function closeOthers(keep){
    for(var i=0;i<groups.length;i++)if(groups[i]!==keep&&groups[i].open)groups[i].open=false;
  }
  for(var i=0;i<groups.length;i++)(function(group){
    var summary=group.querySelector("summary");
    if(summary)summary.addEventListener("click",function(){closeOthers(group);});
    group.addEventListener("toggle",function(){if(group.open)closeOthers(group);});
  })(groups[i]);
  document.addEventListener("click",function(e){
    if(!nav.contains(e.target)&&(!menu||!menu.contains(e.target)))closeOthers(null);
  });
  nav.addEventListener("click",function(e){
    var el=e.target;
    while(el&&el!==nav){if(el.tagName==="A"){closeOthers(null);break;}el=el.parentElement;}
  });
  if(menu)menu.addEventListener("click",function(){if(!nav.classList.contains("open"))closeOthers(null);});
  document.addEventListener("keydown",function(e){
    if(e.key!=="Escape"&&e.keyCode!==27)return;
    for(var i=0;i<groups.length;i++)if(groups[i].open){
      var summary=groups[i].querySelector("summary");
      closeOthers(null);
      if(summary&&nav.contains(document.activeElement))summary.focus();
      break;
    }
  });
})();

/* Main navigation routes Global, Institutions, Campus, News & Events and Admissions to homepage sections.
   Dedicated page URLs and in-section Explore links remain independent. */
(function(){
  var nav=document.getElementById("nav");
  if(!nav)return;
  var home=window.location.pathname==="/"||window.location.pathname==="/index.html";
  var sections={"/global.html":"#global","/institutions.html":"#institutions","/news.html":"#news","/campus.html":"#campus","/admissions.html":"#admissions"};
  var links=nav.querySelectorAll('a[href="/global.html"],a[href="/institutions.html"],a[href="/news.html"],a[href="/campus.html"],a[href="/admissions.html"]');
  for(var i=0;i<links.length;i++){
    var section=sections[links[i].getAttribute("href")];
    if(section)links[i].setAttribute("href",home?section:"/"+section);
  }
})();

/* Conference card photo rotation only — original cover followed by three distinct supplied photos. */
(function(){
  var card=document.querySelector('#news.jnh-section .jnh-event[data-jnh-rotation="conference"]');
  if(!card||!('IntersectionObserver' in window)||!window.matchMedia)return;
  var first=card.querySelector('.jnh-slide.is-current');
  if(!first)return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  var sources=[
    ['/highlight-conference-2492.webp','50% 37%'],
    ['/highlight-conference-2713.webp','50% 33%'],
    ['/highlight-conference-2892.webp','50% 30%']
  ];
  var slides=[first],current=0,incoming=-1,visible=false,hovered=false,focused=false,loaded=false,timer=0,finishTimer=0;
  function prepare(){
    if(loaded)return;
    loaded=true;
    sources.forEach(function(item){
      var img=document.createElement('img');
      img.className='jnh-slide';
      img.alt='';
      img.setAttribute('aria-hidden','true');
      img.width=2048;img.height=1365;
      img.decoding='async';
      img.style.objectPosition=item[1];
      card.insertBefore(img,card.querySelector('.jnh-meta'));
      slides.push(img);
      img.src=item[0];
    });
  }
  function finish(){
    if(finishTimer){clearTimeout(finishTimer);finishTimer=0;}
    if(incoming<0)return;
    slides[current].classList.remove('is-current');
    slides[incoming].classList.add('is-current');
    slides[incoming].classList.remove('is-entering');
    current=incoming;incoming=-1;
  }
  function tick(){
    if(incoming>=0||!visible||document.hidden||reduce.matches||hovered||focused)return;
    var next=(current+1)%slides.length;
    // Skip permanently failed images, but preserve the order of images still loading.
    while(next!==current&&slides[next].complete&&!slides[next].naturalWidth)next=(next+1)%slides.length;
    if(next===current||!slides[next].complete||!slides[next].naturalWidth)return;
    incoming=next;
    slides[next].classList.add('is-entering');
    finishTimer=setTimeout(finish,850);
  }
  function sync(){
    if(timer){clearInterval(timer);timer=0;}
    if(!visible||document.hidden||reduce.matches||hovered||focused){finish();return;}
    prepare();
    timer=setInterval(tick,2500);
  }
  new IntersectionObserver(function(entries){
    var next=entries.some(function(e){return e.isIntersecting&&e.intersectionRatio>=.15;});
    if(next!==visible){visible=next;sync();}
  },{threshold:[0,.15]}).observe(card);
  document.addEventListener('visibilitychange',sync);
  card.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen'){hovered=true;sync();}});
  card.addEventListener('pointerleave',function(){if(hovered){hovered=false;sync();}});
  card.addEventListener('focusin',function(){focused=true;sync();});
  card.addEventListener('focusout',function(e){if(!card.contains(e.relatedTarget)){focused=false;sync();}});
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else if(reduce.addListener)reduce.addListener(sync);
})();

/* Tibyan card photo rotation only — original cover followed by six supplied photos. */
(function(){
  var card=document.querySelector('#news.jnh-section .jnh-event[data-jnh-rotation="tibyan"]');
  if(!card||!('IntersectionObserver' in window)||!window.matchMedia)return;
  var first=card.querySelector('.jnh-slide.is-current');
  if(!first)return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  var sources=[
    ['/highlight-tibyan-0808.webp','50% 35%'],
    ['/highlight-tibyan-0896.webp','50% 35%'],
    ['/highlight-tibyan-1139.webp','50% 35%'],
    ['/highlight-tibyan-1166.webp','50% 55%'],
    ['/highlight-tibyan-speaker.webp','50% 30%'],
    ['/highlight-tibyan-award.webp','50% 35%']
  ];
  var slides=[first],current=0,incoming=-1,visible=false,hovered=false,focused=false,loaded=false,timer=0,finishTimer=0;
  function prepare(){
    if(loaded)return;
    loaded=true;
    sources.forEach(function(item){
      var img=document.createElement('img');
      img.className='jnh-slide';
      img.alt='';
      img.setAttribute('aria-hidden','true');
      img.width=2048;img.height=1365;
      img.decoding='async';
      img.style.objectPosition=item[1];
      card.insertBefore(img,card.querySelector('.jnh-meta'));
      slides.push(img);
      img.src=item[0];
    });
  }
  function finish(){
    if(finishTimer){clearTimeout(finishTimer);finishTimer=0;}
    if(incoming<0)return;
    slides[current].classList.remove('is-current');
    slides[incoming].classList.add('is-current');
    slides[incoming].classList.remove('is-entering');
    current=incoming;incoming=-1;
  }
  function tick(){
    if(incoming>=0||!visible||document.hidden||reduce.matches||hovered||focused)return;
    var next=(current+1)%slides.length;
    // Skip permanently failed images, but preserve the order of images still loading.
    while(next!==current&&slides[next].complete&&!slides[next].naturalWidth)next=(next+1)%slides.length;
    if(next===current||!slides[next].complete||!slides[next].naturalWidth)return;
    incoming=next;
    slides[next].classList.add('is-entering');
    finishTimer=setTimeout(finish,850);
  }
  function sync(){
    if(timer){clearInterval(timer);timer=0;}
    if(!visible||document.hidden||reduce.matches||hovered||focused){finish();return;}
    prepare();
    timer=setTimeout(function(){tick();timer=setInterval(tick,2500);},3250);
  }
  new IntersectionObserver(function(entries){
    var next=entries.some(function(e){return e.isIntersecting&&e.intersectionRatio>=.15;});
    if(next!==visible){visible=next;sync();}
  },{threshold:[0,.15]}).observe(card);
  document.addEventListener('visibilitychange',sync);
  card.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen'){hovered=true;sync();}});
  card.addEventListener('pointerleave',function(){if(hovered){hovered=false;sync();}});
  card.addEventListener('focusin',function(){focused=true;sync();});
  card.addEventListener('focusout',function(e){if(!card.contains(e.relatedTarget)){focused=false;sync();}});
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else if(reduce.addListener)reduce.addListener(sync);
})();

/* Convocation card photo rotation only — original cover followed by six distinct supplied photos. */
(function(){
  var card=document.querySelector('#news.jnh-section .jnh-event[data-jnh-rotation="convocation"]');
  if(!card||!('IntersectionObserver' in window)||!window.matchMedia)return;
  var first=card.querySelector('.jnh-slide.is-current');
  if(!first)return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  var sources=[
    ['/highlight-convocation-2568.webp','50% 48%',1365],
    ['/highlight-convocation-2913.webp','50% 48%',1365],
    ['/highlight-convocation-2946.webp','50% 22%',1365],
    ['/highlight-convocation-2962.webp','50% 28%',1365],
    ['/highlight-convocation-3201.webp','50% 24%',1365],
    ['/highlight-convocation-3236.webp','50% 12%',1882]
  ];
  var slides=[first],current=0,incoming=-1,visible=false,hovered=false,focused=false,loaded=false,timer=0,finishTimer=0;
  function prepare(){
    if(loaded)return;
    loaded=true;
    sources.forEach(function(item){
      var img=document.createElement('img');
      img.className='jnh-slide';
      img.alt='';
      img.setAttribute('aria-hidden','true');
      img.width=2048;img.height=item[2];
      img.decoding='async';
      img.style.objectPosition=item[1];
      card.insertBefore(img,card.querySelector('.jnh-meta'));
      slides.push(img);
      img.src=item[0];
    });
  }
  function finish(){
    if(finishTimer){clearTimeout(finishTimer);finishTimer=0;}
    if(incoming<0)return;
    slides[current].classList.remove('is-current');
    slides[incoming].classList.add('is-current');
    slides[incoming].classList.remove('is-entering');
    current=incoming;incoming=-1;
  }
  function tick(){
    if(incoming>=0||!visible||document.hidden||reduce.matches||hovered||focused)return;
    var next=(current+1)%slides.length;
    // Skip permanently failed images, but preserve the order of images still loading.
    while(next!==current&&slides[next].complete&&!slides[next].naturalWidth)next=(next+1)%slides.length;
    if(next===current||!slides[next].complete||!slides[next].naturalWidth)return;
    incoming=next;
    slides[next].classList.add('is-entering');
    finishTimer=setTimeout(finish,850);
  }
  function sync(){
    if(timer){clearInterval(timer);timer=0;}
    if(!visible||document.hidden||reduce.matches||hovered||focused){finish();return;}
    prepare();
    timer=setTimeout(function(){tick();timer=setInterval(tick,2500);},4000);
  }
  new IntersectionObserver(function(entries){
    var next=entries.some(function(e){return e.isIntersecting&&e.intersectionRatio>=.15;});
    if(next!==visible){visible=next;sync();}
  },{threshold:[0,.15]}).observe(card);
  document.addEventListener('visibilitychange',sync);
  card.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen'){hovered=true;sync();}});
  card.addEventListener('pointerleave',function(){if(hovered){hovered=false;sync();}});
  card.addEventListener('focusin',function(){focused=true;sync();});
  card.addEventListener('focusout',function(e){if(!card.contains(e.relatedTarget)){focused=false;sync();}});
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else if(reduce.addListener)reduce.addListener(sync);
})();

/* GLCT Hadith Seminar card photo rotation only — original cover followed by seven distinct supplied photos. */
(function(){
  var card=document.querySelector('#news.jnh-section .jnh-event[data-jnh-rotation="hadith"]');
  if(!card||!('IntersectionObserver' in window)||!window.matchMedia)return;
  var first=card.querySelector('.jnh-slide.is-current');
  if(!first)return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  var sources=[
    ['/highlight-hadith-01.webp','69% 35%',1365],
    ['/highlight-hadith-02.webp','42% 30%',1365],
    ['/highlight-hadith-03.webp','60% 31%',1365],
    ['/highlight-hadith-04.webp','47% 40%',1365],
    ['/highlight-hadith-05.webp','60% 36%',1365],
    ['/highlight-hadith-07.webp','60% 35%',1365],
    ['/highlight-hadith-08.webp','50% 40%',1365]
  ];
  var slides=[first],current=0,incoming=-1,visible=false,hovered=false,focused=false,loaded=false,timer=0,finishTimer=0;
  function prepare(){
    if(loaded)return;
    loaded=true;
    sources.forEach(function(item){
      var img=document.createElement('img');
      img.className='jnh-slide';
      img.alt='';
      img.setAttribute('aria-hidden','true');
      img.width=2048;img.height=item[2];
      img.decoding='async';
      img.style.objectPosition=item[1];
      card.insertBefore(img,card.querySelector('.jnh-meta'));
      slides.push(img);
      img.src=item[0];
    });
  }
  function finish(){
    if(finishTimer){clearTimeout(finishTimer);finishTimer=0;}
    if(incoming<0)return;
    slides[current].classList.remove('is-current');
    slides[incoming].classList.add('is-current');
    slides[incoming].classList.remove('is-entering');
    current=incoming;incoming=-1;
  }
  function tick(){
    if(incoming>=0||!visible||document.hidden||reduce.matches||hovered||focused)return;
    var next=(current+1)%slides.length;
    for(var attempt=0;attempt<slides.length-1 && (!slides[next].complete||!slides[next].naturalWidth);attempt++){next=(next+1)%slides.length;}
    if(next===current||!slides[next].complete||!slides[next].naturalWidth)return;
    incoming=next;
    slides[next].classList.add('is-entering');
    finishTimer=setTimeout(finish,850);
  }
  function sync(){
    if(timer){clearInterval(timer);timer=0;}
    if(!visible||document.hidden||reduce.matches||hovered||focused){finish();return;}
    prepare();
    timer=setTimeout(function(){tick();timer=setInterval(tick,2500);},2500);
  }
  new IntersectionObserver(function(entries){
    var next=entries.some(function(e){return e.isIntersecting&&e.intersectionRatio>=.15;});
    if(next!==visible){visible=next;sync();}
  },{threshold:[0,.15]}).observe(card);
  document.addEventListener('visibilitychange',sync);
  card.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen'){hovered=true;sync();}});
  card.addEventListener('pointerleave',function(){if(hovered){hovered=false;sync();}});
  card.addEventListener('focusin',function(){focused=true;sync();});
  card.addEventListener('focusout',function(e){if(!card.contains(e.relatedTarget)){focused=false;sync();}});
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else if(reduce.addListener)reduce.addListener(sync);
})();


/* Global engagement: official links on the existing map labels only. */
(function(){
  var links={
    "jge-gaziantep":"https://www.gibtu.edu.tr/",
    "jge-tunis":"https://uz.rnu.tn/",
    "jge-doha":"https://www.dohadictionary.org/",
    "jge-serbia":"https://fis.edu.rs/",
    "jge-mexico":"https://uidal.edu.mx/",
    "jge-florida":"https://usa.edu.eu/"
  };
  Object.keys(links).forEach(function(key){
    var name=document.querySelector("#global .jge-labels ."+key+" > strong");
    if(!name||name.querySelector("a"))return;
    var a=document.createElement("a");
    a.className="jge-official-link";
    a.href=links[key];
    a.target="_blank";
    a.rel="noopener noreferrer";
    a.style.cssText="color:inherit;font:inherit;letter-spacing:inherit;text-decoration:none;cursor:pointer;display:inline;pointer-events:auto";
    while(name.firstChild)a.appendChild(name.firstChild);
    name.appendChild(a);
  });
})();
