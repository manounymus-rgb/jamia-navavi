import { randomBytes, createHash, createCipheriv, createDecipheriv, timingSafeEqual } from 'node:crypto';
import { getVercelOidcToken } from '@vercel/oidc';
import sharp from 'sharp';

// Official-administrator-issued guardian links only. No public student-data intake.
const ORIGIN='https://jamia-navavi-preview.vercel.app';
const CALLBACK=ORIGIN+'/api/admissions-drive-callback';
const STAFF='jamiaadmissions27@gmail.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const COURSES=new Set(['NAVAVI','NAVAVIYYA','JAZARI','HIFZ','DARS']);
const SESSION='__Host-jamia-office-session', LOGIN='__Host-jamia-office-login';
const INVITE_TTL=48*60*60*1000, SESSION_TTL=15*60*1000;
const MAX_FILE=1300000, MAX_BODY=4000000;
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
function normalizePhone(s){if(typeof s!=='string'||!/^[+\d ()-]{7,24}$/.test(s))return null;const d=s.replace(/\D/g,'');if(d.length===10)return '91'+d;if(d.length>=11&&d.length<=15)return d;return null;}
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
 if(permissions.nextPageToken||!Array.isArray(ps)||ps.length!==2||!ps.some(x=>x.type==='user'&&x.role==='owner'&&x.emailAddress?.toLowerCase()===STAFF)||!ps.some(x=>x.type==='user'&&x.role==='writer'&&x.emailAddress?.toLowerCase()===account.toLowerCase()))throw {stage:'sheets-privacy'};
 const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values/';
 const header=await remote('sheets-header',base+encodeURIComponent("'Applications'!A1:V1"),{headers:auth});
 if(JSON.stringify(header.values?.[0])!==JSON.stringify(HEAD))throw {stage:'sheets-header'};
 return {auth,base};
}
function readInvite(token,key){
 const p=unseal(token,key,'jamia:guardian-invite:2026-27:v1');
 return age(p,INVITE_TTL)&&safeId(p.folder)&&safeId(p.id)&&COURSES.has(p.course)&&normalizePhone(p.phone)===p.phone&&['institution-record','direct-staff-verification'].includes(p.method)&&p.guardianVerified===true?p:null;
}
function applicationNo(id){return 'JAMIA-27-'+createHash('sha256').update(id).digest('hex').slice(0,16).toUpperCase();}
function officeForm(){return '<p>For the designated <strong>adult admissions administrator only</strong>. Verify the named parent or legal guardian’s authority through reliable institutional records or direct verification before issuing a private link. Do not send a link to an unverified contact.</p><form method="post"><input type="hidden" name="action" value="issue"><label>Verified guardian phone<input name="phone" type="tel" required maxlength="24" placeholder="+91…"></label><label>Programme<select name="course" required><option value="">Select</option>'+[...COURSES].map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>How did you verify guardian authority?<select name="method" required><option value="">Select</option><option value="institution-record">Existing reliable institutional record</option><option value="direct-staff-verification">Direct identity and guardian-authority verification by staff</option></select></label><label><input name="verified" type="checkbox" value="yes" required> I am the authorized adult administrator and have confirmed this guardian’s identity, authority, informed authorization and verified contact. The institution approves the document requirements, access restrictions, and 90-day retention process.</label><p><button type="submit">Create single-use registration link</button></p></form><form method="post"><input type="hidden" name="action" value="logout"><button type="submit">Sign out</button></form><p><small>Links expire after 48 hours and may only be used for one application. Share them privately with the verified guardian.</small></p>';}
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
 if(request.method==='GET')return authenticated?html('Guardian verification & registration links',officeForm(),{'Referrer-Policy':'same-origin'}):loginPage(url.searchParams.has('login')?'Sign-in failed. Use the designated official admissions account.':'');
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
 if(action!=='issue'||form.get('verified')!=='yes'||form.size!==5)return error('Guardian verification confirmation required.',422);
 const phone=normalizePhone(form.get('phone')),course=form.get('course'),method=form.get('method');
 if(!phone||!COURSES.has(course)||!['institution-record','direct-staff-verification'].includes(method))return html('Check guardian information',officeForm());
 try{
  const drive=await driveContext(key);
  await sheetsContext(); // Verify headers and authorization only, never applicant rows.
  const ids=await remote('invite-reservation','https://www.googleapis.com/drive/v3/files/generateIds?count=1&space=drive&type=files',{headers:drive.auth});
  if(!safeId(ids.ids?.[0]))throw {stage:'invite-reservation'};
  const p={folder:ids.ids[0],id:randomBytes(18).toString('base64url'),issued:Date.now(),phone,course,method,guardianVerified:true};
  const link=ORIGIN+'/registration.html#guardian='+seal(p,key,'jamia:guardian-invite:2026-27:v1');
  return html('Private registration link created','<p>Send this link only to the verified guardian. It expires in 48 hours and accepts one application. The recipient must confirm consent and enter the verified phone number.</p><label>Registration link<textarea readonly>'+escape(link)+'</textarea></label><p><a class="action" href="'+escape(CALLBACK)+'">Create another link</a></p>',{'Referrer-Policy':'no-referrer'});
 }catch{return html('Could not issue link','<p>Private storage or admissions sheet verification did not pass. No student information was accepted.</p><p><a class="action" href="'+escape(CALLBACK)+'">Return to admissions office</a></p>');}
}
async function formBounded(request){
 const ct=request.headers.get('content-type')||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(ct))throw 'Use the registration form.';
 const n=Number(request.headers.get('content-length'));if(n>MAX_BODY)throw 'Uploads are too large. Use smaller images.';
 const reader=request.body?.getReader();if(!reader)throw 'Missing data.';
 let size=0;const chunks=[];try{while(true){const d=await reader.read();if(d.done)break;size+=d.value.byteLength;if(size>MAX_BODY){await reader.cancel();throw 'Uploads are too large. Use smaller images.';}chunks.push(d.value);}}finally{reader.releaseLock();}
 try{return await new Response(Buffer.concat(chunks),{headers:{'Content-Type':ct}}).formData();}catch{throw 'Invalid upload.';}
}
const fields={name:100,dob:10,gender:25,guardian:100,contact:24,wa:24,address:500,district:100,state:100,course:20,institution:150,level:100,madrasa:150,qualifications:500,consent:8};
const docKinds=['identity','birth','photo'];
async function sanitizedImage(file){
 if(!file||typeof file==='string'||!['image/jpeg','image/png'].includes(file.type)||file.size<32||file.size>MAX_FILE)throw 'Choose a clear JPG or PNG image under 1.3 MB.';
 const buf=Buffer.from(await file.arrayBuffer());
 const jpeg=buf[0]===255&&buf[1]===216&&buf[2]===255;
 const png=buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(!(file.type==='image/jpeg'&&jpeg)&&!(file.type==='image/png'&&png))throw 'Invalid image format.';
 try{
  const image=sharp(buf,{limitInputPixels:20000000,failOn:'error',animated:false});
  const metadata=await image.metadata();if(!['jpeg','png'].includes(metadata.format)||!metadata.width||!metadata.height||metadata.pages>1)throw Error();
  const out=await image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:88,mozjpeg:true}).toBuffer();
  if(out.length>MAX_FILE)throw Error();return out;
 }catch{throw 'An image could not be safely processed. Please choose a smaller JPG or PNG.';}
}
export async function validateApplication(form,invite){
 const seen=new Set();for(const [k] of form){if(seen.has(k)||(!Object.hasOwn(fields,k)&&!docKinds.includes(k)))throw 'Invalid or duplicate field.';seen.add(k);}
 const v={};for(const [k,max] of Object.entries(fields)){
  const s=form.get(k);if(typeof s!=='string'||s.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s))throw 'Check the application details.';
  v[k]=s.trim();if(!['wa','madrasa','qualifications'].includes(k)&&!v[k])throw 'Complete all required fields.';
 }
 if(v.consent!=='true'||v.course!==invite.course||normalizePhone(v.contact)!==invite.phone)throw 'Guardian contact or programme does not match the verified registration link.';
 if(v.wa&&!normalizePhone(v.wa))throw 'Enter a valid WhatsApp number.';
 if(!['Male','Female','Prefer not to say'].includes(v.gender))throw 'Select a valid gender option.';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v.dob)||!Number.isFinite(Date.parse(v.dob))||new Date(v.dob).toISOString().slice(0,10)!==v.dob||v.dob>new Date().toISOString().slice(0,10)||v.dob<'1900-01-01')throw 'Check the date of birth.';
 const files={};for(const kind of docKinds){const f=form.get(kind);if(!f){if(kind!=='photo'||v.course!=='NAVAVIYYA')throw 'Attach all required documents.';continue;}files[kind]=await sanitizedImage(f);}
 return {v,files};
}
async function uploadImage(ctx,folder,kind,bytes){
 const boundary='jamia_'+randomBytes(16).toString('hex');
 const metadata={name:kind+'.jpg',mimeType:'image/jpeg',parents:[folder],appProperties:{jamiaAdmissions:'2026-27',documentType:kind}};
 const raw=Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: image/jpeg\r\n\r\n'),bytes,Buffer.from('\r\n--'+boundary+'--\r\n')]);
 const f=await remote('document-upload','https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{...ctx.auth,'Content-Type':'multipart/related; boundary='+boundary},body:raw});
 if(!safeId(f.id))throw {stage:'document-upload'};return f.id;
}
async function persist(data,invite,key){
 const ctx=await driveContext(key),sheets=await sheetsContext(),id=applicationNo(invite.id),enc=encodeURIComponent(invite.folder),folderUrl='https://www.googleapis.com/drive/v3/files/'+enc;
 // A pre-generated Drive ID is the single-use reservation: a concurrent retry gets 409.
 try{const f=await remote('reserve-application','https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({id:invite.folder,name:id,mimeType:'application/vnd.google-apps.folder',parents:[ctx.folderId],appProperties:{jamiaAdmissions:'2026-27',application:id,status:'pending'}})});if(f.id!==invite.folder)throw {stage:'reserve-application'};}
 catch(e){if(e.status===409){const f=await remote('existing-submission',folderUrl+'?fields=appProperties,parents,trashed',{headers:ctx.auth});if(!f.trashed&&f.parents?.includes(ctx.folderId)&&f.appProperties?.application===id&&f.appProperties.status==='complete')return {ok:true,applicationId:id,duplicate:true};throw {stage:'reserved'};}throw e;}
 try{
  const permissions=await remote('application-folder-privacy',folderUrl+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:ctx.auth});
  if(permissions.nextPageToken||permissions.permissions?.length!==1||!permissions.permissions.every(x=>x.type==='user'&&x.role==='owner'&&x.emailAddress?.toLowerCase()===STAFF))throw {stage:'application-folder-privacy'};
  const d={};for(const kind of docKinds)if(data.files[kind])d[kind]=await uploadImage(ctx,invite.folder,kind,data.files[kind]);
  const v=data.v,time=new Date().toISOString();
  const row=[id,time,v.course,v.name,v.dob,v.gender,v.guardian,v.contact,v.wa,v.address,v.district,v.state,v.institution,v.level,v.madrasa,v.qualifications,'Authorization verified by admissions administrator; explicit consent '+time,'Received — staff verification pending; file '+d.identity,'Received — staff verification pending; file '+d.birth,d.photo?'Received — file '+d.photo:'Optional — not supplied','Received','Guardian verified: '+invite.method+'; private folder '+invite.folder+'; retention per approved institutional policy'];
  await remote('application-sheet-write',sheets.base+encodeURIComponent("'Applications'!A1:V1")+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers:{...sheets.auth,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
  await remote('application-complete',folderUrl,{method:'PATCH',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({appProperties:{jamiaAdmissions:'2026-27',application:id,status:'complete'}})});
  return {ok:true,applicationId:id,duplicate:false};
 }catch(e){try{await remote('application-review',folderUrl,{method:'PATCH',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({appProperties:{jamiaAdmissions:'2026-27',application:id,status:'needs-review'}})});}catch{}throw {stage:'review',id};}
}
export default {async fetch(request){
 const key=config();
 if(key&&request.method==='GET'){
  const check=new URL(request.url).searchParams.get('check');
  if(check?.length===48&&eq(createHash('sha256').update(check).digest('hex'),'15ba8af71950a3d73f0f496ae7176202944933e96d1e5bbff7ef031e37b9f4a8')){
   try{await driveContext(key);await sheetsContext();const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKUlEQVR4nO3NMQEAAAjDMMC/52ECvlRA00nqs3m9AwAAAAAAAAAAgMMWx/EDPS4YA2MAAAAASUVORK5CYII=','base64');const processed=await sanitizedImage(new File([png],'synthetic.png',{type:'image/png'}));if(processed.length<32)throw {stage:'image-processing'};return json({ok:true,driveRestricted:true,sheetRestricted:true,headerVerified:true,syntheticImageProcessed:true,applicantRecordsAccessed:false});}
   catch(e){return json({ok:false,stage:typeof e?.stage==='string'&&/^[a-z-]{1,48}$/.test(e.stage)?e.stage:'image-or-config'},502);}
  }
 }
 if(!key||request.method!=='POST'||request.headers.get('origin')!==ORIGIN)return error('Registration link required.',403);
 const p=readInvite(request.headers.get('x-jamia-invite'),key);if(!p)return error('This guardian registration link is invalid or expired. Please contact admissions.',403);
 if(request.headers.get('x-jamia-action')==='check')return json({ok:true,course:p.course});
 if(request.headers.get('x-jamia-action')!=='submit')return error('Invalid action.',400);
 try{const form=await formBounded(request),data=await validateApplication(form,p);return json(await persist(data,p,key));}
 catch(e){if(typeof e==='string')return error(e,422);if(e?.stage==='reserved'||e?.stage==='review')return error('The application could not be confirmed. Please contact admissions with reference '+applicationNo(p.id)+'. Do not resend the files.',409);return error('Secure submission could not be completed. Please try again or contact admissions.',503);}
}};
