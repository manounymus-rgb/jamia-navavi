(()=>{'use strict';
const by=id=>document.getElementById(id);
const set=(id,value)=>{by(id).textContent=value;};
const state=(message,kind='closed')=>{const s=by('jp-status');s.textContent=message;s.dataset.state=kind;s.hidden=!message;};
const money=value=>'₹'+new Intl.NumberFormat('en-IN').format(value);
const todayIST=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const dayAfter=date=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
function ageAt(dob,date){const [y,m,d]=dob.split('-').map(Number);const [Y,M,D]=date.split('-').map(Number);return Y-y-(M<m||(M===m&&D<d)?1:0);}
let event=null,requestId=null,busy=false,uncertain=false;
const fallbackEvents=[{
 id:'tibyan-madrasa-2027',
 name:'TIBYAN',
 subtitle:'Madrasa Students’ Qur’an Recitation Competition',
 start:'2027-01-01',
 end:'2027-01-25',
 period:'1–25 January 2027',
 finale:'25 January 2027',
 cutoff:'2016-01-01',
 eligibility:'Madrasa students born after 1 January 2016',
 format:'Online competition',
 prizes:[3333,2222,1111],
 encouragement:313,
 encouragementCount:10,
 open:true
}];
function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function showCatalogue(events,selected){
 const list=by('jp-events');list.replaceChildren();
 for(const item of events){
  const link=make('a','jp-event');link.href='/programmes.html?event='+encodeURIComponent(item.id);
  if(item.id===selected?.id)link.setAttribute('aria-current','true');
  link.append(make('strong','',item.name+' — '+item.subtitle),make('small','',item.period+' · '+(item.open?'Registration open':'Registration not open')));
  list.append(link);
 }
 by('jp-list').hidden=!events.length||(events.length===1&&!!selected);
}
function render(item){
 event=item;document.title=item.name+' | Programme Registration | Jamia Imam Navavi (RA)';
 set('jp-title',item.name);set('jp-subtitle',item.subtitle);set('jp-eligibility',item.eligibility);set('jp-eligibility-meta',item.eligibility);set('jp-format',item.format);set('jp-period-pill',item.period);set('jp-period',item.period);set('jp-finale',item.finale);
 set('jp-register-title','Register for '+item.name+'.');
 const awards=by('jp-awards');awards.replaceChildren();
 const ranks=['First prize','Second prize','Third prize'];
 item.prizes.forEach((amount,i)=>{const card=make('div','jp-prize');card.append(make('span','',ranks[i]||'Prize'),make('strong','',money(amount)));awards.append(card);});
 const encouragement=by('jp-encouragement');encouragement.replaceChildren(make('strong','',money(item.encouragement)),document.createTextNode(' each for '+item.encouragementCount+' participants'));
 const dob=by('jp-dob');dob.min=dayAfter(item.cutoff);dob.max=[todayIST(),item.start].sort()[0];
 set('jp-age-help','Age on '+new Date(item.start+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})+'.');
 dob.addEventListener('input',()=>{const v=dob.value;by('jp-age').value=v&&v>item.cutoff&&v<=dob.max?String(ageAt(v,item.start)):'';});
 by('jp-fields').disabled=!item.open;
 set('jp-cta',item.open?'Register Now':'Registration details');
 state(item.open?'':'Registration is not open yet. The form will be enabled once the organisers confirm the secure registration arrangements.',item.open?'open':'closed');
 by('jp-detail').hidden=false;
}
by('jp-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!event?.open||busy||uncertain)return;
 const form=e.currentTarget;if(!form.reportValidity())return;
 const d=by('jp-dob').value;if(d<=event.cutoff||d>by('jp-dob').max){state('Please check the date-of-birth eligibility.','error');return;}
 const f=new FormData(form);
 let phone=String(f.get('phone')||'').replace(/[\s()-]/g,'');if(phone.startsWith('+91'))phone=phone.slice(3);else if(/^91\d{10}$/.test(phone))phone=phone.slice(2);
 if(!/^[6-9]\d{9}$/.test(phone)){state('Enter a valid 10-digit Indian guardian mobile number.','error');by('jp-phone').focus();return;}
 try{requestId ||= crypto.randomUUID();}catch{state('Secure registration requires a supported browser.','error');return;}
 const payload={event:event.id,requestId,name:String(f.get('name')||'').trim(),dob:d,madrasa:String(f.get('madrasa')||'').trim(),guardian:String(f.get('guardian')||'').trim(),phone,address:String(f.get('address')||'').trim(),district:String(f.get('district')||'').trim(),state:String(f.get('state')||'').trim(),consent:f.get('consent')==='on',website:String(f.get('website')||'')};
 busy=true;by('jp-submit').disabled=true;set('jp-submit','Submitting…');state('Submitting securely. Please do not close this page.','open');
 try{
  const r=await fetch('/api/programme-registration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'same-origin',cache:'no-store'});
  const data=await r.json();
  if(r.ok&&data.ok===true&&typeof data.reference==='string'){
   form.reset();by('jp-age').value='';form.hidden=true;by('jp-status').hidden=true;set('jp-reference',data.reference);by('jp-success').hidden=false;by('jp-success').focus();requestId=null;return;
  }
  if(r.status===400||r.status===403||r.status===429){state(data.message||'Please review the form.','error');return;}
  uncertain=true;state(data.message||'Submission was not confirmed. Please contact the organisers before submitting again.','error');
 }catch{uncertain=true;state('Submission could not be confirmed. Please contact the organisers before submitting again.','error');}
 finally{busy=false;set('jp-submit','Submit registration');by('jp-submit').disabled=uncertain;}
});
async function load(){
 let events;
 try{
  const r=await fetch('/api/programme-registration',{cache:'no-store',credentials:'same-origin'});const data=await r.json();
  if(!r.ok||!data.ok||!Array.isArray(data.events))throw new Error();
  events=data.events.length?data.events:fallbackEvents;
 }catch{events=fallbackEvents;}
 const id=new URLSearchParams(location.search).get('event');
 const selected=id?events.find(x=>x.id===id):events[0];
 showCatalogue(events,selected);
 if(!selected){set('jp-loading',id?'This programme could not be found. Choose an available programme below.':'There are no programmes listed yet.');return;}
 render(selected);by('jp-loading').hidden=true;
 if(location.hash==='#register')requestAnimationFrame(()=>by('register').scrollIntoView());
}
load();
})();