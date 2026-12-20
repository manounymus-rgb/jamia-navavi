
(function(){
var head=document.querySelector('.jn-subpage .jn-top>header.jn-architectural-header'),nav=document.getElementById('nav'),menu=document.getElementById('menu'),search=document.getElementById('search');
if(!head||!nav||!menu)return;
var mobile=window.matchMedia('(max-width:1199px)'),pending=false;
var wrap=head.parentElement,hero=document.querySelector('main .jn-pagehero, main .jsp-archive-hero')||wrap;
function reserve(){if(!head.classList.contains('jn-scrolled')){var height=head.offsetHeight+'px';if(wrap.style.minHeight!==height)wrap.style.minHeight=height;}}

function sync(){pending=false;reserve();var past=hero.getBoundingClientRect().bottom<=0;head.classList.toggle('jn-scrolled',past);if(!past)head.classList.remove('jn-cursor-reveal');}
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');nav.querySelectorAll('details').forEach(function(d){d.open=false;});}
window.addEventListener('scroll',function(){if(!pending){pending=true;requestAnimationFrame(sync);}},{passive:true});window.addEventListener('resize',function(){wrap.style.minHeight='';sync();});sync();
function onResize(){if(!mobile.matches)closeMenu();wrap.style.minHeight='';sync();}
if(mobile.addEventListener)mobile.addEventListener('change',onResize);else mobile.addListener(onResize);
document.addEventListener('click',function(e){if(nav.classList.contains('open')&&!head.contains(e.target))closeMenu();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&nav.classList.contains('open')&&!nav.querySelector('details[open]')){closeMenu();menu.focus();}});
if(search)search.addEventListener('click',closeMenu);
var fine=window.matchMedia('(hover:hover) and (pointer:fine)'),hideTimer=0;
function hideCursorNav(){clearTimeout(hideTimer);hideTimer=0;head.classList.remove('jn-cursor-reveal');if(!head.querySelector(':focus-visible'))closeMenu();}
function showCursorNav(){clearTimeout(hideTimer);hideTimer=0;head.classList.add('jn-cursor-reveal');}
function scheduleHide(){if(!hideTimer)hideTimer=setTimeout(hideCursorNav,220);}
document.addEventListener('mousemove',function(e){
 if(!fine.matches||!head.classList.contains('jn-scrolled'))return;
 if(e.clientY<=12||head.contains(e.target)){showCursorNav();}else{scheduleHide();}
},{passive:true});
document.documentElement.addEventListener('mouseleave',function(){if(head.classList.contains('jn-scrolled'))scheduleHide();});
window.addEventListener('blur',function(){if(head.classList.contains('jn-scrolled'))hideCursorNav();});

})();
