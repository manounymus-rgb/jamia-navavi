/* One navbar controller for the homepage and all inner pages. */
(function(){
'use strict';
var head=document.querySelector('#home.hero>header.jn-architectural-header,.jn-subpage .jn-top>header.jn-architectural-header');
var nav=document.getElementById('nav'),menu=document.getElementById('menu'),search=document.getElementById('search');
if(!head||!nav||!menu)return;
/* Programme hub: one direct link in the shared desktop and mobile menu. */
var programmeLink=nav.querySelector('a[href="/programmes.html"]');
var admissionsLink=nav.querySelector('a[href="/admissions.html"]');
if(!programmeLink&&admissionsLink&&admissionsLink.parentElement===nav){
  programmeLink=document.createElement('a');
  programmeLink.href='/programmes.html';
  programmeLink.textContent='Programmes';
  admissionsLink.after(programmeLink);
}
if(programmeLink&&window.location.pathname==='/programmes.html'){
  programmeLink.classList.add('active');
  programmeLink.setAttribute('aria-current','page');
}
var home=head.parentElement.id==='home',wrap=head.parentElement;
/* Home waits for the full hero; inner pages wait only for their own top navbar. */
var revealBoundary=wrap;
var mobile=window.matchMedia('(max-width:1199px)'),fine=window.matchMedia('(hover:hover) and (pointer:fine)');
var pending=false,hideTimer=0,cursorAtTop=false,groups=nav.querySelectorAll('details');
function reserve(){
  if(home||head.classList.contains('jn-scrolled'))return;
  var height=head.offsetHeight+'px';if(wrap.style.minHeight!==height)wrap.style.minHeight=height;
}
function closeGroups(keep){for(var i=0;i<groups.length;i++)if(groups[i]!==keep&&groups[i].open)groups[i].open=false;}
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');closeGroups(null);}
function sync(){
  pending=false;reserve();
  var wasScrolled=head.classList.contains('jn-scrolled');
  var past=revealBoundary.getBoundingClientRect().bottom<=0;
  head.classList.toggle('jn-scrolled',past);
  if(!past){head.classList.remove('jn-cursor-reveal');clearTimeout(hideTimer);hideTimer=0;reserve();}
  else if(!home&&!wasScrolled&&fine.matches&&cursorAtTop)showCursorNav();
}
function hideCursorNav(){clearTimeout(hideTimer);hideTimer=0;head.classList.remove('jn-cursor-reveal');if(!head.querySelector(':focus-visible'))closeMenu();}
function showCursorNav(){clearTimeout(hideTimer);hideTimer=0;head.classList.add('jn-cursor-reveal');}
function scheduleHide(){if(!hideTimer)hideTimer=setTimeout(hideCursorNav,220);}
function onResize(){if(!mobile.matches)closeMenu();if(!home)wrap.style.minHeight='';sync();}
window.addEventListener('scroll',function(){if(!pending){pending=true;requestAnimationFrame(sync);}},{passive:true});
window.addEventListener('resize',onResize);
if(mobile.addEventListener)mobile.addEventListener('change',onResize);else if(mobile.addListener)mobile.addListener(onResize);
menu.addEventListener('click',function(){if(nav.classList.contains('open'))closeMenu();else{nav.classList.add('open');menu.setAttribute('aria-expanded','true');}});
for(var i=0;i<groups.length;i++)(function(group){
  var summary=group.querySelector('summary');
  if(summary)summary.addEventListener('click',function(){closeGroups(group);});
  group.addEventListener('toggle',function(){if(group.open)closeGroups(group);});
})(groups[i]);
nav.addEventListener('click',function(e){if(e.target.closest('a'))closeMenu();});
document.addEventListener('click',function(e){if(!head.contains(e.target))closeMenu();else if(!nav.contains(e.target)&&!menu.contains(e.target))closeGroups(null);});
document.addEventListener('keydown',function(e){
  if(e.key!=='Escape'&&e.keyCode!==27)return;
  for(var i=0;i<groups.length;i++)if(groups[i].open){var summary=groups[i].querySelector('summary');closeGroups(null);if(summary&&nav.contains(document.activeElement))summary.focus();return;}
  if(nav.classList.contains('open')){closeMenu();menu.focus();}
});
if(search)search.addEventListener('click',closeMenu);
document.addEventListener('mousemove',function(e){
  if(!fine.matches)return;
  cursorAtTop=e.clientY<=12;
  if(!head.classList.contains('jn-scrolled'))return;
  if(cursorAtTop||head.contains(e.target))showCursorNav();else scheduleHide();
},{passive:true});
document.documentElement.addEventListener('mouseleave',function(){cursorAtTop=false;if(head.classList.contains('jn-scrolled'))scheduleHide();});
window.addEventListener('blur',function(){cursorAtTop=false;if(head.classList.contains('jn-scrolled'))hideCursorNav();});
/* Logo returns to Home from internal pages; on Home, reset and refresh as before. */
var logo=head.querySelector('a.brand');
if(home&&logo)logo.addEventListener('click',function(e){
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  try{if('scrollRestoration' in history)history.scrollRestoration='manual';history.replaceState(history.state,'',logo.getAttribute('href'));document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0);window.location.reload();}
  catch(error){window.location.assign(logo.href);}
});
sync();
})();
