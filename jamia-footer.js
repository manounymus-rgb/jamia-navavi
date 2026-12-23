/* Shared footer foreground reveal and local Back to top action. */
(function(){
  'use strict';
  var footer=document.querySelector('#contact.footer.jn-premium-footer');
  if(!footer)return;
  // Policy links shared across the institutional footer (review branch).
  var management=footer.querySelector('.footer-management');
  if(management&&!management.querySelector('.jn-pf-policy-links')){
    var policyNav=document.createElement('nav');policyNav.className='jn-pf-policy-links';policyNav.setAttribute('aria-label','Website policies');
    [['/privacy-policy.html','Privacy Policy'],['/terms-of-service.html','Terms of Service']].forEach(function(item){var link=document.createElement('a');link.href=item[0];link.textContent=item[1];policyNav.appendChild(link);});
    management.appendChild(policyNav);
  }
  var top=footer.querySelector('.jn-pf-top');
  if(top)top.addEventListener('click',function(e){
    if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(!('scrollBehavior' in document.documentElement.style))return;
    e.preventDefault();
    window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  if(!('IntersectionObserver' in window)||!window.matchMedia)return;
  var motion=window.matchMedia('(prefers-reduced-motion: reduce)'),desktop=window.matchMedia('(min-width:601px)'),observer;
  function sync(){
    if(observer)observer.disconnect();
    footer.classList.remove('jn-pf-motion','jn-pf-visible');
    if(motion.matches||!desktop.matches)return;
    observer=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting&&e.intersectionRatio>=.06)footer.classList.add('jn-pf-visible');
        else if(!e.isIntersecting)footer.classList.remove('jn-pf-visible');
      });
    },{threshold:[0,.06]});
    var rect=footer.getBoundingClientRect();
    if(rect.bottom>0&&rect.top<window.innerHeight)footer.classList.add('jn-pf-visible');
    footer.classList.add('jn-pf-motion');
    observer.observe(footer);
  }
  sync();
  [motion,desktop].forEach(function(m){if(m.addEventListener)m.addEventListener('change',sync);else if(m.addListener)m.addListener(sync)});
})();
