import { randomBytes, createHash, createCipheriv, createDecipheriv, timingSafeEqual } from 'node:crypto';
import { getVercelOidcToken } from '@vercel/oidc';

// Public first-stage registration for adult guardians, activated only by the official adult administrator. No document uploads.
const ORIGIN='https://jamia-navavi-preview.vercel.app';
const CALLBACK=ORIGIN+'/api/admissions-drive-callback';
const STAFF='jamiaadmissions27@gmail.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const COURSES=new Set(['NAVAVI','NAVAVIYYA','JAZARI','HIFZ','DARS']);
const SESSION='__Host-jamia-office-session', LOGIN='__Host-jamia-office-login';
const FORM_TTL=2*60*60*1000, SESSION_TTL=15*60*1000;
const MAX_BODY=10000;
const HEAD=['Application No.','Submitted At','Course','Applicant Name','Date of Birth','Gender','Parent / Guardian Name','Parent / Guardian Contact','WhatsApp Number','Address','District','State / Region','Last Studied Institution','Last Completed Class','Madrasa / Islamic Education','Additional Qualifications','Guardian Consent','Aadhaar Verification','Birth Certificate Verification','Photograph Status','Application Status','Staff Notes'];
const HEADERS={'Cache-Control':'no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const json=(v,status=200)=>Response.json(v,{status,headers:HEADERS});
const error=(message,status=400)=>json({ok:false,message},status);
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(x);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function eq(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function config(){const key=process.env.JAMIA_DRIVE_CREDENTIAL_KEY;return process.env.VERCEL_ENV==='production'&&/^[0-9a-f]{64}$/i.test(key||'')&&process.env.GOOGLE_DRIVE_CREDENTIAL_BUNDLE&&process.env.GOOGLE_DRIVE_CLIENT_ID&&process.env.GOOGLE_DRIVE_CLIENT_SECRET&&process.env.JAMIA_ADMISSION_TEST_SHEET?Buffer.from(key,'hex'):null;}
function seal(p,key,aad){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(aad));const b=Buffer.concat([c.update(JSON.stringify(p)),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b]).toString('base64url');}
function unseal(s,key,aad){try{if(typeof s!=='string'||s.length>3500||!/^[A-Za-z0-9_-]+$/.test(s))return null;const b=Buffer.from(s,'base64url');if(b.length<29)return null;const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAAD(Buffer.from(aad));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8'));}catch{return null;}}
function age(p,ttl){return p&&Number.isFinite(p.issued)&&p.issued<=Date.now()&&Date.now()-p.issued<=ttl;}
function cookie(name,v,age){return name+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;}
function getCookie(req,name){const a=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));return a.length===1?a[0].slice(name.length+1):null;}
function normalizePhone(s){
 if(typeof s!=='string'||s.length>40)return null;
 const normalized=s.normalize('NFKC').replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u0D66-\u0D6F]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x0D66?0x0D66:c.charCodeAt(0)>=0x0966?0x0966:c.charCodeAt(0)>=0x06F0?0x06F0:0x0660))).replace(/[\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g,'').trim();
 if(!/^[+0-9\s().\-\u2010-\u2015\u2212]+$/.test(normalized))return null;
 const compact=normalized.replace(/[\s().\-\u2010-\u2015\u2212]/g,'');
 if(!/^\+?\d+$/.test(compact))return null;
 const international=compact.startsWith('+')||compact.startsWith('00');
 const digits=compact.startsWith('+')?compact.slice(1):compact.startsWith('00')?compact.slice(2):compact;
 if(digits.length<7||digits.length>15||/^0+$/.test(digits)||(international&&digits.startsWith('0')))return null;
 return compact;
}
function html(title,body,extra={}){return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escape(title)+'</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#f6f5ee;color:#133b36;margin:0}main{max-width:680px;margin:45px auto;padding:28px;border:1px solid #d6ded7;border-radius:16px;background:white}h1{font-size:27px}label{display:block;margin:13px 0}input:not([type=checkbox]),select,textarea{display:block;box-sizing:border-box;width:100%;padding:10px;border:1px solid #aab8b2;border-radius:7px;font:inherit}button,a.action{display:inline-block;background:#15574a;color:white;padding:12px 18px;border:0;border-radius:8px;font:inherit;text-decoration:none;cursor:pointer}small{display:block;color:#505e57}code{overflow-wrap:anywhere}textarea{min-height:90px}@media(max-width:760px){main{margin:12px;padding:20px}}</style></head><body><main><h1>'+escape(title)+'</h1>'+body+'</main></body></html>',{headers:{...HEADERS,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; base-uri 'none'; frame-ancestors 'none'",...extra}});}
function redirect(location,cookies=[]){const h=new Headers({...HEADERS,Location:location});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h});}
async function remote(stage,url,opts={}){let r;try{r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(18000)});}catch{throw {stage};}if(!r.ok)throw {stage,status:r.status};try{return await r.json();}catch{throw {stage};}}
async function driveContext(key){
 const b=process.env.GOOGLE_DRIVE_CREDENTIAL_BUNDLE;
 const p=typeof b==='string'&&b.startsWith('v1.')?unseal(b.slice(3),key,'jamia:drive:credential:v1'):null;
 if(!p||p.account!==STAFF||p.scope!==SCOPE||!safeId(p.folderId)||typeof p.refreshToken!=='string')throw {stage:'drive-config'};
 const token=await remote('drive-refresh','https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GOOGLE_DRIVE_CLIENT_ID,client_secret:process.env.GOOGLE_DRIVE_CLIENT_SECRET,refresh_token:p.refreshToken,grant_type:'refresh_token'})});
 if(typeof token.access_token!=='string'||(token.scope&&token.scope!==SCOPE))throw {stage:'drive-scope'};
 const auth={Authorization:'Bearer '+token.access_token};
 const a=await remote('drive-account','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:auth});
 if(a.user?.emailAddress?.toLowerCase()!==STAFF)throw {stage:'drive-account'};
 const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.folderId);
 const folder=await remote('folder',''+url+'?fields=mimeType,trashed,appProperties',{headers:auth});
 if(folder.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||folder.appProperties?.jamiaAdmissionsFolder!=='2026-27')throw {stage:'folder'};
 const perms=await remote('folder-privacy',url+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:auth});
 if(perms.nextPageToken||perms.permissions?.length!==1||!perms.permissions.every(x=>x.type==='user'&&x.role==='owner'&&x.emailAddress?.toLowerCase()===STAFF))throw {stage:'folder-privacy'};
 return {auth,folderId:p.folderId};
}
async function sheetsContext(){
 const provider=process.env.JAMIA_ADMISSION_WIF_PROVIDER,account=process.env.JAMIA_ADMISSION_SERVICE_ACCOUNT,sheet=process.env.JAMIA_ADMISSION_TEST_SHEET;
 if(!provider||!account||!sheet)throw {stage:'sheets-config'};
 let jwt;try{jwt=await getVercelOidcToken({audience:'https://iam.googleapis.com/'+provider});}catch{throw {stage:'sheets-oidc'};}
 const sts=await remote('sheets-sts','https://sts.googleapis.com/v1/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grantType:'urn:ietf:params:oauth:grant-type:token-exchange',audience:'//iam.googleapis.com/'+provider,scope:'https://www.googleapis.com/auth/cloud-platform',requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:jwt})});
 if(typeof sts.access_token!=='string')throw {stage:'sheets-sts'};
 const access=await remote('sheets-account','https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(account)+':generateAccessToken',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sts.access_token},body:JSON.stringify({scope:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/drive.metadata.readonly'],lifetime:'600s'})});
 if(typeof access.accessToken!=='string')throw {stage:'sheets-account'};
 const auth={Authorization:'Bearer '+access.accessToken};
 const permissions=await remote('sheets-privacy','https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(sheet)+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:auth});
 const ps=permissions.permissions;
 // Permit the official owner, the website service account, and at most one explicitly
 // approved named staff editor. Public, domain, group and unidentifiable grants fail closed.
 if(permissions.nextPageToken||!Array.isArray(ps)||ps.length<2||ps.length>3||
   ps.some(x=>x.type!=='user'||!['owner','writer'].includes(x.role)||typeof x.emailAddress!=='string'||!x.emailAddress.includes('@'))||
   ps.filter(x=>x.role==='owner').length!==1||
   !ps.some(x=>x.role==='owner'&&x.emailAddress.toLowerCase()===STAFF)||
   !ps.some(x=>x.role==='writer'&&x.emailAddress.toLowerCase()===account.toLowerCase()))throw {stage:'sheets-privacy'};
 const members=ps.map(x=>({email:x.emailAddress.toLowerCase(),role:x.role,service:x.emailAddress.toLowerCase()===account.toLowerCase()})).sort((a,b)=>a.email.localeCompare(b.email));
 if(new Set(members.map(x=>x.email)).size!==members.length)throw {stage:'sheets-privacy'};
 const acl=createHash('sha256').update(sheet+':'+JSON.stringify(members)).digest('hex');
 const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values/';
 const header=await remote('sheets-header',base+encodeURIComponent("'Applications'!A1:V1"),{headers:auth});
 if(JSON.stringify(header.values?.[0])!==JSON.stringify(HEAD))throw {stage:'sheets-header'};
 return {auth,base,acl,members};
}

const BASIC_CONTROL='jamiaInitialRegistration';
const BASIC_SEASON='2026-27';
async function getControl(ctx){
 const q=new URLSearchParams({q:"'"+ctx.folderId+"' in parents and trashed = false and appProperties has { key='"+BASIC_CONTROL+"' and value='"+BASIC_SEASON+"' }",spaces:'drive',fields:'files(id,appProperties),nextPageToken',pageSize:'10'});
 const list=await remote('registration-control','https://www.googleapis.com/drive/v3/files?'+q,{headers:ctx.auth});
 if(list.nextPageToken||!Array.isArray(list.files)||list.files.length>1)throw {stage:'registration-control'};
 const marker=list.files[0];
 if(marker&&(!safeId(marker.id)||!['open','paused'].includes(marker.appProperties?.status)))throw {stage:'registration-control'};
 return marker||null;
}
async function setControl(ctx,status,acl,collectDob=false){
 const marker=await getControl(ctx);
 const metadata={appProperties:{[BASIC_CONTROL]:BASIC_SEASON,status,...(status==='open'?{acl,collectDob:collectDob?'yes':'no'}:{collectDob:'no'} )}};
 if(marker){
  await remote('registration-control','https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(marker.id),{method:'PATCH',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify(metadata)});
 }else{
  await remote('registration-control','https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({...metadata,name:'Jamia - Initial Registration Control 2026-27',mimeType:'text/plain',parents:[ctx.folderId]})});
 }
}
function applicationNo(id){return 'JAMIA-27-'+createHash('sha256').update(id).digest('hex').slice(0,16).toUpperCase();}
async function officeForm(){
 let permissions;
 try{permissions=await sheetsContext();}
 catch(e){return '<p>The private Admissions Sheet or its header could not be verified. Public, group, or domain sharing is not allowed.</p><p>Review the sheet sharing settings with the responsible adult owner.</p><form method="post"><input type="hidden" name="action" value="pause"><button type="submit">Pause registration</button></form><form method="post"><input type="hidden" name="action" value="logout"><button type="submit">Sign out</button></form>';}
 const members=permissions.members.map(x=>'<li>'+escape(x.email)+' — '+escape(x.service?'website service account':x.role==='owner'?'official owner':'additional named editor')+'</li>').join('');
 return '<p>One-time admission opening by the responsible adult institutional administrator. Applicants do not need to use this page, sign in or request a link.</p><h2>Private sheet access</h2><p>Confirm that the human accounts below belong to authorized adult admissions staff. The fixed website service account may append registrations. No public, domain or group access is permitted.</p><ul>'+members+'</ul><form method="post"><input type="hidden" name="action" value="open"><input type="hidden" name="acl" value="'+escape(permissions.acl)+'"><label><input name="approved" type="checkbox" value="yes" required> I am the responsible adult admissions administrator. I approve the listed institutional staff accounts, limited initial registration details, guardian consent, records access and retention process. The institution will verify guardian authority before collecting further student information or documents.</label><p><label><input name="collectDob" type="checkbox" value="yes"> Enable student Date of Birth for course eligibility. I approve collecting the exact date as part of initial registration, only from adult guardians, with the same private records access and retention controls.</label></p><p><button type="submit">Open registration</button></p></form><form method="post"><input type="hidden" name="action" value="pause"><button type="submit">Pause registration</button></form><form method="post"><input type="hidden" name="action" value="logout"><button type="submit">Sign out</button></form><p><small>Opening is required once. If the Sheet’s sharing list changes, submissions pause automatically until the adult administrator approves the updated access list.</small></p>';
}
function loginPage(message=''){return html('Jamia Admissions Office',(message?'<p>'+escape(message)+'</p>':'')+'<p>Official adult admissions administrator sign-in. Applicant Google sign-in is not required.</p><form method="post"><input type="hidden" name="action" value="staff-login"><button type="submit">Sign in as admissions administrator</button></form>',{'Referrer-Policy':'same-origin'});}
export async function staffHandler(request){
 const key=config();if(!key)return html('Admissions office unavailable','<p>Admissions configuration is incomplete. Contact the institution.</p>');
 const url=new URL(request.url);
 if(request.method==='GET'&&(url.searchParams.has('code')||url.searchParams.has('error'))){
  const p=unseal(getCookie(request,LOGIN),key,'jamia:office-oauth:v1');
  if(!age(p,300000)||!eq(p.state,url.searchParams.get('state'))||url.searchParams.has('error'))return redirect(CALLBACK,[cookie(LOGIN,'',0)]);
  try{
   const t=await remote('office-token','https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:url.searchParams.get('code'),client_id:process.env.GOOGLE_DRIVE_CLIENT_ID,client_secret:process.env.GOOGLE_DRIVE_CLIENT_SECRET,redirect_uri:CALLBACK,grant_type:'authorization_code',code_verifier:p.verifier})});
   if(typeof t.access_token!=='string'||t.scope!==SCOPE)throw {stage:'office-scope'};
   const a=await remote('office-account','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:{Authorization:'Bearer '+t.access_token}});
   if(a.user?.emailAddress?.toLowerCase()!==STAFF)throw {stage:'office-account'};
   return redirect(CALLBACK,[cookie(LOGIN,'',0),cookie(SESSION,seal({account:STAFF,issued:Date.now()},key,'jamia:office-session:v1'),900)]);
  }catch{return redirect(CALLBACK+'?login=failed',[cookie(LOGIN,'',0),cookie(SESSION,'',0)]);}
 }
 const session=unseal(getCookie(request,SESSION),key,'jamia:office-session:v1');
 const authenticated=age(session,SESSION_TTL)&&session.account===STAFF;
 if(request.method==='GET')return authenticated?html('Open admission registration',await officeForm(),{'Referrer-Policy':'same-origin'}):loginPage(url.searchParams.has('login')?'Sign-in failed. Use the designated official admissions account.':'');
 if(request.method!=='POST'||request.headers.get('origin')!==ORIGIN||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return error('Request rejected.',403);
 const raw=await request.text();if(raw.length>500)return error('Request rejected.',413);
 const form=new URLSearchParams(raw),action=form.get('action');
 if(action==='staff-login'&&raw==='action=staff-login'){
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  const a=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  a.search=new URLSearchParams({client_id:process.env.GOOGLE_DRIVE_CLIENT_ID,redirect_uri:CALLBACK,response_type:'code',scope:SCOPE,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',access_type:'online',prompt:'select_account',login_hint:STAFF});
  return redirect(a.href,[cookie(LOGIN,seal({state,verifier,issued:Date.now()},key,'jamia:office-oauth:v1'),300)]);
 }
 if(!authenticated)return error('Official administrator sign-in required.',403);
 if(action==='logout')return redirect(CALLBACK,[cookie(SESSION,'',0)]);
 if(action!=='open'&&action!=='pause')return error('Invalid administrator action.',422);
 if(action==='open'&&(form.get('approved')!=='yes'||form.size!==(form.get('collectDob')==='yes'?4:3)||[...form.keys()].some(k=>!['action','approved','acl','collectDob'].includes(k))||new Set(form.keys()).size!==form.size||(form.has('collectDob')&&form.get('collectDob')!=='yes')||!/^[a-f0-9]{64}$/.test(form.get('acl')||'')))return error('Adult administrator approval is required.',422);
 if(action==='pause'&&form.size!==1)return error('Invalid administrator action.',422);
 try{
  const ctx=await driveContext(key);
  let acl;
  if(action==='open'){const sheets=await sheetsContext();if(!eq(sheets.acl,form.get('acl')))throw {stage:'acl-changed'};acl=sheets.acl;} // permissions and header only; never applicant rows.
  await setControl(ctx,action==='open'?'open':'paused',acl,action==='open'&&form.get('collectDob')==='yes');
  return html(action==='open'?'Initial registration opened':'Initial registration paused',action==='open'?'<p>Guardians can now open the public registration page directly, enter basic details and consent, and submit. '+(form.get('collectDob')==='yes'?'Student Date of Birth is enabled. ':'Student Date of Birth is not enabled. ')+'No upload or individually issued link is required.</p><p><a class="action" href="'+escape(ORIGIN+'/registration.html')+'">Open registration page</a></p>':'<p>New submissions are paused. Existing records are unchanged.</p><p><a class="action" href="'+escape(CALLBACK)+'">Return to admissions office</a></p>');
 }catch(e){const message=e?.stage==='sheets-privacy'?'The Sheet must be restricted to the named official staff and website service account. Review Share settings.':e?.stage==='acl-changed'?'The sheet access list changed. Review the accounts and approve again.':e?.stage==='sheets-header'?'The Applications sheet columns do not match the approved application format.':e?.stage==='folder-privacy'?'The system control folder is not private. Review sharing before opening registration.':'Private storage or admissions sheet verification did not pass.';return html('Registration not changed','<p>'+escape(message)+' No applicant records were accessed.</p><p><a class="action" href="'+escape(CALLBACK)+'">Return to admissions office</a></p>');}
}

const FIELDS={name:100,gender:25,guardian:100,contact:40,wa:40,address:500,district:100,state:100,course:20,institution:150,level:100,madrasa:150,qualifications:500,consent:8,website:100};
const OPTIONAL=new Set(['wa','madrasa','madrasaClass','qualifications','website']);
const bucket=new Map();
function rateOK(request,key,kind){
 // Per-runtime best-effort anti-abuse. No raw IPs saved in the application records.
 const raw=request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')||'unknown';
 const ip=createHash('sha256').update(key).update(raw.slice(0,150)).digest('hex');
 const tag=kind+':'+ip,now=Date.now(),limit=kind==='init'?24:12;
 if(bucket.size>1000)for(const [k,v] of bucket)if(v.exp<now)bucket.delete(k);
 if(bucket.size>1500)bucket.clear();
 const value=bucket.get(tag);
 if(!value||value.exp<now){bucket.set(tag,{count:1,exp:now+600000});return true;}
 if(value.count>=limit)return false;
 value.count++;return true;
}
function readToken(s,key){const p=unseal(s,key,'jamia:initial-registration:2026-27:v1');return age(p,FORM_TTL)&&safeId(p.receipt)&&safeId(p.id)?p:null;}
async function readBounded(request){
 const ct=request.headers.get('content-type')||'';if(!/^application\/json(?:;|$)/i.test(ct))throw 'Use the registration form.';
 const n=Number(request.headers.get('content-length'));if(n>MAX_BODY)throw 'Request too large.';
 const reader=request.body?.getReader();if(!reader)throw 'Missing registration information.';
 let size=0;const chunks=[];try{while(true){const d=await reader.read();if(d.done)break;size+=d.value.byteLength;if(size>MAX_BODY){await reader.cancel();throw 'Request too large.';}chunks.push(d.value);}}finally{reader.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw 'Invalid form submission.';}
}
function todayIST(){return new Date(Date.now()+330*60000).toISOString().slice(0,10);}
function validDob(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>todayIST())return false;const parsed=new Date(s+'T00:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===s;}
export function validateRegistration(data,collectDob=false){
 const fields={...FIELDS,...(collectDob?{dob:10}:{}),...(data&&typeof data==='object'&&Object.hasOwn(data,'madrasaClass')?{madrasaClass:100}:{})};
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==Object.keys(fields).length||Object.keys(data).some(k=>!Object.hasOwn(fields,k)))throw 'Invalid form submission.';
 const v={};for(const [k,max] of Object.entries(fields)){
  const s=data[k];if(typeof s!=='string'||s.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s))throw 'Check the registration details.';
  v[k]=s.trim();if(!OPTIONAL.has(k)&&!v[k])throw 'Complete all required fields.';
 }
 if(v.website!==''||v.consent!=='true')throw 'Adult guardian consent is required.';
 if(!COURSES.has(v.course)||!['Male','Female','Prefer not to say'].includes(v.gender))throw 'Select a valid course and gender option.';
 if(!normalizePhone(v.contact))throw 'Enter a valid parent / guardian contact number.';
 if(v.wa&&!normalizePhone(v.wa))throw 'Enter a valid WhatsApp number, or leave it blank.';
 if(collectDob&&!validDob(v.dob))throw 'Enter a valid student date of birth that is not in the future.';
 // Exact DOB only when expressly enabled; government identifiers, documents and photos are never accepted.
 for(const k of ['name','guardian','address','district','state','institution','level','madrasa','madrasaClass','qualifications']){
  if(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(v[k]))throw 'Do not enter Aadhaar or other identification numbers.';
 }
 return v;
}
function madrasaDetails(v){return v.madrasaClass?[v.madrasa,'Current / Last Completed Class: '+v.madrasaClass].filter(Boolean).join('\n'):v.madrasa;}
async function persist(v,p,key){
 const ctx=await driveContext(key);
 const control=await getControl(ctx);if(control?.appProperties?.status!=='open')throw {stage:'paused'};
 const sheets=await sheetsContext();if(!eq(sheets.acl,control.appProperties.acl))throw {stage:'acl-changed'};
 if(p.collectDob===true&&control.appProperties.collectDob!=='yes')throw {stage:'dob-scope-changed'};
 const id=applicationNo(p.id),receiptUrl='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.receipt);
 // Receipt stores only the reference and state; no student or guardian data in Drive.
 try{const f=await remote('reserve-registration','https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({id:p.receipt,name:'Initial Registration Receipt '+id,mimeType:'text/plain',parents:[ctx.folderId],appProperties:{jamiaInitialReceipt:BASIC_SEASON,application:id,status:'pending'}})});if(f.id!==p.receipt)throw {stage:'reserve-registration'};}
 catch(e){if(e.status===409){const f=await remote('existing-registration',receiptUrl+'?fields=appProperties,parents,trashed',{headers:ctx.auth});if(!f.trashed&&f.parents?.includes(ctx.folderId)&&f.appProperties?.application===id&&f.appProperties.status==='complete')return {ok:true,applicationId:id,duplicate:true};throw {stage:'reserved'};}throw e;}
 try{
  const time=new Date().toISOString();
  const row=[id,time,v.course,v.name,p.collectDob===true?v.dob:'',v.gender,v.guardian,v.contact,v.wa,v.address,v.district,v.state,v.institution,v.level,madrasaDetails(v),v.qualifications,'Adult guardian self-declared consent'+(p.collectDob===true?' (includes date of birth)':'')+' '+time,'Not requested at initial registration','Not requested at initial registration','Not requested at initial registration','Initial registration received','Guardian correspondence address; initial enquiry only. Adult admissions team verifies guardian before collecting additional private information. No documents or photos received.'];
  const result=await remote('registration-sheet-write',sheets.base+encodeURIComponent("'Applications'!A1:V1")+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers:{...sheets.auth,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
  if(result.updates?.updatedRows!==1)throw {stage:'sheet-result'};
  await remote('registration-complete',receiptUrl,{method:'PATCH',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({appProperties:{jamiaInitialReceipt:BASIC_SEASON,application:id,status:'complete'}})});
  return {ok:true,applicationId:id,duplicate:false};
 }catch(e){try{await remote('registration-review',receiptUrl,{method:'PATCH',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({appProperties:{jamiaInitialReceipt:BASIC_SEASON,application:id,status:'needs-review'}})});}catch{}throw {stage:'review',id};}
}
export default {async fetch(request){
 const key=config();
 if(!key||request.method!=='POST'||request.headers.get('origin')!==ORIGIN)return error('Registration request rejected.',403);
 const action=request.headers.get('x-jamia-action');
 if(action!=='init'&&action!=='submit')return error('Invalid action.',400);
 if(!rateOK(request,key,action))return error('Too many requests. Please wait a few minutes.',429);
 if(action==='init'){
  try{
   const ctx=await driveContext(key),control=await getControl(ctx);
   if(control?.appProperties?.status!=='open')return error('Registration is not yet open. Please contact the admissions office.',503);
   const sheets=await sheetsContext();if(!eq(sheets.acl,control.appProperties.acl))return error('Registration is temporarily paused for an access review. Contact admissions.',503);
   const ids=await remote('receipt-reservation','https://www.googleapis.com/drive/v3/files/generateIds?count=1&space=drive&type=files',{headers:ctx.auth});
   if(!safeId(ids.ids?.[0]))throw {stage:'reservation'};
   const collectDob=control.appProperties.collectDob==='yes';
   return json({ok:true,collectDob,...(collectDob?{maxDob:todayIST()}:{}),token:seal({id:randomBytes(18).toString('base64url'),receipt:ids.ids[0],issued:Date.now(),collectDob},key,'jamia:initial-registration:2026-27:v1')});
  }catch{return error('Registration service is temporarily unavailable. Please contact admissions.',503);}
 }
 const p=readToken(request.headers.get('x-jamia-registration'),key);
 if(!p||Date.now()-p.issued<1200)return error('Registration session expired or invalid. Reload the form.',403);
 try{const data=validateRegistration(await readBounded(request),p.collectDob===true);return json(await persist(data,p,key));}
 catch(e){if(typeof e==='string')return error(e,422);if(e?.stage==='reserved'||e?.stage==='review')return error('Registration could not be confirmed. Contact admissions with reference '+applicationNo(p.id)+'. Do not submit a duplicate.',409);if(e?.stage==='paused')return error('Registration is currently paused. Contact admissions.',503);if(e?.stage==='dob-scope-changed')return error('Registration details have changed. Reload the form before submitting.',409);return error('Registration could not be completed. Please contact admissions or try again later.',503);}
}};
