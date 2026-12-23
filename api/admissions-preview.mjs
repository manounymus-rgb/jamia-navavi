import { createHash, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';
import { getVercelOidcToken } from '@vercel/oidc';

// Direct-upload integration preview. Applicant data and arbitrary documents are
// deliberately rejected. Only generated, exact-match fictional fixtures can pass.
// Production student intake requires a separate, adult-admin-controlled consent
// and authorization workflow; no live switch is present in this public route.
const COURSE=new Set(['NAVAVI','NAVAVIYYA','JAZARI','HIFZ','DARS']);
const TYPES=['aadhaar','birth','photo'];
const FIXTURE_B64={"aadhaar":"JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTcxID4+CnN0cmVhbQpCVCAvRjEgMTggVGYgNTAgNzQwIFRkIChTWU5USEVUSUMgVEVTVCBPTkxZKSBUaiAwIC0zNSBUZCAvRjEgMTIgVGYgKFNhbXBsZSBpZGVudGl0eS1kb2N1bWVudCB1cGxvYWQpIFRqIDAgLTIyIFRkIChObyBwZXJzb25hbCBpbmZvcm1hdGlvbi4gTm90IGFuIGlkZW50aXR5IGRvY3VtZW50LikgVGogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjUzMwolJUVPRgo=","birth":"JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTY4ID4+CnN0cmVhbQpCVCAvRjEgMTggVGYgNTAgNzQwIFRkIChTWU5USEVUSUMgVEVTVCBPTkxZKSBUaiAwIC0zNSBUZCAvRjEgMTIgVGYgKFNhbXBsZSBiaXJ0aC1kb2N1bWVudCB1cGxvYWQpIFRqIDAgLTIyIFRkIChObyBwZXJzb25hbCBpbmZvcm1hdGlvbi4gTm90IGFuIGlkZW50aXR5IGRvY3VtZW50LikgVGogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjUzMAolJUVPRgo=","photo":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2j8AAAAASUVORK5CYII="};
const FIXTURES=Object.fromEntries(TYPES.map(k=>[k,Buffer.from(FIXTURE_B64[k],'base64')]));
const MIME={aadhaar:'application/pdf',birth:'application/pdf',photo:'image/png'};
const NAMES={aadhaar:'sample-identity.pdf',birth:'sample-birth.pdf',photo:'sample-photo.png'};
const STAFF='jamiaadmissions27@gmail.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const LIMIT=16000;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
const json=(o,status=200)=>Response.json(o,{status,headers});
const fail=(message,status=422)=>json({ok:false,message},status);
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(x);
function originAllowed(request){
 const origins=new Set(['https://jamia-navavi-preview.vercel.app']);
 for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+$/i.test(host))origins.add('https://'+host);
 return origins.has(request.headers.get('origin'));
}
async function boundedForm(request){
 const ct=request.headers.get('content-type')||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(ct))throw 'Only generated multipart sample files are accepted.';
 const length=Number(request.headers.get('content-length'));
 if(Number.isFinite(length)&&length>LIMIT)throw 'Preview upload is too large.';
 const reader=request.body?.getReader();if(!reader)throw 'Missing upload body.';
 let size=0;const chunks=[];
 try{
  while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>LIMIT){await reader.cancel();throw 'Preview upload is too large.';}chunks.push(r.value);}
 }finally{reader.releaseLock();}
 try{return await new Response(Buffer.concat(chunks),{headers:{'Content-Type':ct}}).formData();}
 catch{throw 'Malformed sample upload.';}
}
export async function validateForm(form){
 const allowed=new Set(['mode','course','consent','requestId',...TYPES]);
 const counts=new Map();
 for(const [key] of form){if(!allowed.has(key))throw 'Only synthetic sample fields are accepted.';counts.set(key,(counts.get(key)||0)+1);if(counts.get(key)>1)throw 'Duplicate upload field.';}
 for(const k of ['mode','course','consent','requestId','aadhaar','birth'])if(!counts.has(k))throw 'Required sample field missing.';
 const course=form.get('course'),requestId=form.get('requestId');
 if(form.get('mode')!=='synthetic-direct-upload'||form.get('consent')!=='true')throw 'Confirm the synthetic preview.';
 if(!COURSE.has(course))throw 'Select a valid programme.';
 if(typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))throw 'Restart the preview and try again.';
 if(course!=='NAVAVIYYA'&&!counts.has('photo'))throw 'A sample photograph is required for this programme.';
 const files={};
 for(const kind of TYPES){
  if(!counts.has(kind))continue;
  const file=form.get(kind);
  if(typeof file==='string'||!file||file.name!==NAMES[kind]||file.type!==MIME[kind]||file.size!==FIXTURES[kind].length)throw 'Only the supplied fictional sample files are accepted.';
  const bytes=Buffer.from(await file.arrayBuffer());
  if(!bytes.equals(FIXTURES[kind]))throw 'Real documents and altered files are not accepted in preview.';
  files[kind]=bytes;
 }
 const id='DEMO-27-'+createHash('sha256').update(course+':'+requestId).digest('hex').slice(0,16).toUpperCase();
 return {id,course,files};
}
function fixedForm(course='NAVAVI',photo=true){
 const form=new FormData();
 form.set('mode','synthetic-direct-upload');form.set('course',course);form.set('consent','true');form.set('requestId','3b3baf93-b6da-421a-8b73-65a25db98f38');
 for(const k of TYPES)if(k!=='photo'||photo)form.set(k,new Blob([FIXTURES[k]],{type:MIME[k]}),NAMES[k]);
 return form;
}
async function remote(stage,url,options={}){
 try{
  const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error();
  return await r.json();
 }catch{throw {stage};}
}
function decryptDrive(){
 try{
  const key=process.env.JAMIA_DRIVE_CREDENTIAL_KEY,encoded=process.env.GOOGLE_DRIVE_CREDENTIAL_BUNDLE;
  if(!/^[0-9a-f]{64}$/i.test(key||'')||!/^v1\.[A-Za-z0-9_-]{1,3500}$/.test(encoded||''))throw Error();
  const b=Buffer.from(encoded.slice(3),'base64url');
  const dec=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),b.subarray(0,12));
  dec.setAAD(Buffer.from('jamia:drive:credential:v1'));dec.setAuthTag(b.subarray(12,28));
  const p=JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]).toString('utf8'));
  if(p.account!==STAFF||p.scope!==DRIVE_SCOPE||!validId(p.folderId)||typeof p.refreshToken!=='string'||!p.refreshToken)throw Error();
  return p;
 }catch{throw {stage:'drive-configuration'};}
}
async function driveContext(){
 const p=decryptDrive();
 const token=await remote('drive-refresh','https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GOOGLE_DRIVE_CLIENT_ID,client_secret:process.env.GOOGLE_DRIVE_CLIENT_SECRET,refresh_token:p.refreshToken,grant_type:'refresh_token'})});
 if(typeof token.access_token!=='string'||(token.scope&&token.scope!==DRIVE_SCOPE))throw {stage:'drive-scope'};
 const auth={Authorization:'Bearer '+token.access_token};
 const about=await remote('drive-account','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:auth});
 if(about.user?.emailAddress?.toLowerCase()!==STAFF)throw {stage:'drive-account'};
 const base='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.folderId);
 const folder=await remote('drive-folder',base+'?fields=mimeType,trashed,appProperties',{headers:auth});
 if(folder.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||folder.appProperties?.jamiaAdmissionsFolder!=='2026-27')throw {stage:'drive-folder'};
 const perms=await remote('drive-privacy',base+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:auth});
 if(perms.nextPageToken||perms.permissions?.length!==1||!perms.permissions.every(x=>x.type==='user'&&x.role==='owner'&&x.emailAddress?.toLowerCase()===STAFF))throw {stage:'drive-privacy'};
 return {auth,folderId:p.folderId};
}
async function writeFixture(ctx,kind,bytes){
 if(!TYPES.includes(kind)||!Buffer.isBuffer(bytes)||!bytes.equals(FIXTURES[kind]))throw {stage:'fixture-validation'};
 const metadata={name:'Jamia - Direct Upload Test - '+NAMES[kind],mimeType:MIME[kind],parents:[ctx.folderId],appProperties:{jamiaSyntheticTest:'direct-20261223',fixture:kind}};
 const boundary='jamia_'+randomBytes(18).toString('hex');
 const body=Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: '+MIME[kind]+'\r\n\r\n'),bytes,Buffer.from('\r\n--'+boundary+'--\r\n')]);
 const file=await remote('drive-upload','https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{...ctx.auth,'Content-Type':'multipart/related; boundary='+boundary},body});
 if(!validId(file.id))throw {stage:'drive-upload'};
 let r;
 try{r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media',{headers:ctx.auth,redirect:'error',signal:AbortSignal.timeout(15000)});}
 catch{throw {stage:'drive-readback'};}
 if(!r.ok||!Buffer.from(await r.arrayBuffer()).equals(bytes))throw {stage:'drive-readback'};
}
async function sheetTest(){
 const provider=process.env.JAMIA_ADMISSION_WIF_PROVIDER,account=process.env.JAMIA_ADMISSION_SERVICE_ACCOUNT,sheet=process.env.JAMIA_ADMISSION_TEST_SHEET;
 if(!provider||!account||!sheet||process.env.VERCEL_ENV!=='production')throw {stage:'sheets-config'};
 let subjectToken;try{subjectToken=await getVercelOidcToken({audience:'https://iam.googleapis.com/'+provider});}catch{throw {stage:'sheets-oidc'};}
 const sts=await remote('sheets-sts','https://sts.googleapis.com/v1/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grantType:'urn:ietf:params:oauth:grant-type:token-exchange',audience:'//iam.googleapis.com/'+provider,scope:'https://www.googleapis.com/auth/cloud-platform',requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken})});
 if(typeof sts.access_token!=='string')throw {stage:'sheets-sts'};
 const access=await remote('sheets-impersonation','https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(account)+':generateAccessToken',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sts.access_token},body:JSON.stringify({scope:['https://www.googleapis.com/auth/spreadsheets'],lifetime:'600s'})});
 if(typeof access.accessToken!=='string')throw {stage:'sheets-impersonation'};
 const auth={Authorization:'Bearer '+access.accessToken};
 const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values/';
 const range=base+encodeURIComponent("'Integration Test'!A1:C3"),target=base+encodeURIComponent("'Integration Test'!A3:C3");
 const existing=await remote('sheets-read',range,{headers:auth});
 if(JSON.stringify(existing.values?.[0])!==JSON.stringify(['Test ID','Status','Mode']))throw {stage:'sheets-header'};
 const row=['TEST-DIRECT-20261223','CONNECTED','Synthetic direct-upload only'];
 const old=existing.values?.[2]||[];
 if(JSON.stringify(old)===JSON.stringify(row))return;
 if(old.some(x=>x!==''))throw {stage:'sheets-row-occupied'};
 await remote('sheets-write',target+'?valueInputOption=RAW',{method:'PUT',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
 const verified=await remote('sheets-readback',target,{headers:auth});
 if(JSON.stringify(verified.values?.[0])!==JSON.stringify(row))throw {stage:'sheets-readback'};
}
async function syntheticIntegration(){
 const form=fixedForm();const data=await validateForm(form);
 const ctx=await driveContext();
 for(const k of TYPES)await writeFixture(ctx,k,data.files[k]);
 await sheetTest();
 return {ok:true,mode:'synthetic-direct-upload',drive:'3 fictional files written and read back',sheets:'fixed integration-test row verified',liveApplicantIntake:false};
}
export default {
 async fetch(request){
  if(request.method==='GET'&&process.env.VERCEL_ENV==='production'){
   const check=new URL(request.url).searchParams.get('check');
   if(check?.length===48&&same(createHash('sha256').update(check).digest('hex'),'9b7c6df59cf1404299779ea1c65ea3ee85dd495553e8f2d92af3e70533554731')){
    try{return json(await syntheticIntegration());}
    catch(e){const s=typeof e?.stage==='string'&&/^[a-z-]{1,40}$/.test(e.stage)?e.stage:'unknown';return json({ok:false,mode:'synthetic-direct-upload',stage:s},502);}
   }
  }
  if(request.method!=='POST')return fail('Synthetic direct-upload POST only.',405);
  if(!originAllowed(request))return fail('Origin rejected.',403);
  try{
   const form=await boundedForm(request),data=await validateForm(form);
   return json({ok:true,mode:'synthetic-direct-upload',applicationId:data.id,course:data.course,photoStatus:data.files.photo?'sample-validated':'optional-skipped',filesValidated:Object.keys(data.files).length,stored:false});
  }catch(e){return fail(typeof e==='string'?e:'The synthetic upload could not be validated.');}
 }
};
