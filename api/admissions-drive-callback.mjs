// Official account enrollment. No applicant data, document upload or raw
// OAuth credentials are accepted from or returned to the browser.
import {randomBytes, createHash, createCipheriv, createDecipheriv, timingSafeEqual} from 'node:crypto';

const ORIGIN='https://jamia-navavi-preview.vercel.app';
const PATH='/api/admissions-drive-callback';
const REDIRECT=ORIGIN+PATH;
const STAFF='jamiaadmissions27@gmail.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const FOLDER='Jamia Admissions 2026-27 - Private Documents';
const SESSION='__Host-jamia-drive-enroll';
const RESULT='__Host-jamia-drive-enroll-result';
const TTL=300000;
const headers={'Cache-Control':'no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'"};
const getConfig=()=>({id:process.env.GOOGLE_DRIVE_CLIENT_ID,secret:process.env.GOOGLE_DRIVE_CLIENT_SECRET,key:process.env.JAMIA_DRIVE_CREDENTIAL_KEY});
const sessionKey=secret=>createHash('sha256').update('jamia-drive-enrollment-v1:'+secret).digest();
function seal(value,key,context){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
 c.setAAD(Buffer.from(context));
 const payload=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),payload]).toString('base64url');
}
function unseal(value,key,context){
 try{
  if(!value||value.length>3500)return null;
  const b=Buffer.from(value,'base64url');if(b.length<29)return null;
  const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  d.setAAD(Buffer.from(context));d.setAuthTag(b.subarray(12,28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8'));
 }catch{return null;}
}
const validSession=(p,ttl=TTL)=>p&&Number.isFinite(p.issued)&&p.issued<=Date.now()&&Date.now()-p.issued<=ttl;
const cookie=(name,value,age)=>name+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
function getCookie(request,name){
 const values=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 return values.length===1?values[0].slice(name.length+1):null;
}
function eq(a,b){
 if(typeof a!=='string'||typeof b!=='string')return false;
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}
function page(title,description,content='',other={}){
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title></head><body><main><h1>'+title+'</h1><p>'+description+'</p>'+content+'<p>Real applications and document uploads are not enabled by this step.</p></main></body></html>';
 return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8',...other}});
}
function finish(secret,result){
 const h=new Headers({...headers,Location:REDIRECT+'?result=1'});
 h.append('Set-Cookie',cookie(SESSION,'',0));
 h.append('Set-Cookie',cookie(RESULT,seal({...result,issued:Date.now()},sessionKey(secret),'result'),180));
 return new Response(null,{status:303,headers:h});
}
async function remote(stage,url,options={}){
 let r;try{r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw {stage};}
 if(!r.ok)throw {stage};try{return await r.json()}catch{throw {stage};}
}
async function prepareFolder(accessToken){
 const h={Authorization:'Bearer '+accessToken};
 const about=await remote('account-verification','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:h});
 if(about.user?.emailAddress?.toLowerCase()!==STAFF)throw {stage:'wrong-account'};
 const q=new URLSearchParams({q:"trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='jamiaAdmissionsFolder' and value='2026-27' }",spaces:'drive',fields:'files(id,name),nextPageToken',pageSize:'10'});
 const found=await remote('folder-lookup','https://www.googleapis.com/drive/v3/files?'+q,{headers:h});
 let id=found.files?.[0]?.id;
 if(!id){
  const folder=await remote('folder-creation','https://www.googleapis.com/drive/v3/files?fields=id',{
   method:'POST',headers:{...h,'Content-Type':'application/json'},
   body:JSON.stringify({name:FOLDER,mimeType:'application/vnd.google-apps.folder',appProperties:{jamiaAdmissionsFolder:'2026-27'}})
  });id=folder.id;
 }
 if(typeof id!=='string'||!id)throw {stage:'folder-creation'};
 const perms=await remote('folder-privacy','https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:h});
 if(perms.nextPageToken||!Array.isArray(perms.permissions)||perms.permissions.length!==1||perms.permissions.some(p=>p.type!=='user'||p.role!=='owner'||p.emailAddress?.toLowerCase()!==STAFF))throw {stage:'folder-privacy'};
 return id;
}

const VERIFY_DIGEST='d793e9d93cb340aaf66d0a5ef648580b8640c6f3e71623d0128d7f3951d1e2e6';
const TEST_BODY='JAMIA ADMISSIONS — SYNTHETIC CONNECTION TEST\nNo student information.\n';
function validBundle(b){
 return b&&b.account===STAFF&&b.scope===SCOPE&&typeof b.refreshToken==='string'&&b.refreshToken.length>0&&typeof b.folderId==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(b.folderId);
}
async function verifyPersisted(config){
 const encoded=process.env.GOOGLE_DRIVE_CREDENTIAL_BUNDLE||'';
 if(!encoded.startsWith('v1.'))throw {stage:'bundle-format'};
 const b=unseal(encoded.slice(3),Buffer.from(config.key,'hex'),'jamia:drive:credential:v1');
 if(!validBundle(b))throw {stage:'bundle-invalid'};
 const token=await remote('refresh','https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.id,client_secret:config.secret,refresh_token:b.refreshToken,grant_type:'refresh_token'})});
 if(typeof token.access_token!=='string'||(token.scope&&token.scope!==SCOPE))throw {stage:'scope'};
 const h={Authorization:'Bearer '+token.access_token};
 const about=await remote('account','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:h});
 if(about.user?.emailAddress?.toLowerCase()!==STAFF)throw {stage:'account'};
 const base='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(b.folderId);
 const folder=await remote('folder',base+'?fields=mimeType,trashed,appProperties',{headers:h});
 if(folder.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||folder.appProperties?.jamiaAdmissionsFolder!=='2026-27')throw {stage:'folder'};
 const perms=await remote('privacy',base+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:h});
 if(perms.nextPageToken||!Array.isArray(perms.permissions)||perms.permissions.length!==1||!perms.permissions.every(p=>p.type==='user'&&p.role==='owner'&&p.emailAddress?.toLowerCase()===STAFF))throw {stage:'privacy'};
 const boundary='jamia_'+randomBytes(18).toString('hex');
 const metadata={name:'Jamia - Persistent Drive Synthetic Test.txt',mimeType:'text/plain',parents:[b.folderId],appProperties:{jamiaSyntheticTest:'persistent-20261223'}};
 const body=['--'+boundary,'Content-Type: application/json; charset=UTF-8','',JSON.stringify(metadata),'--'+boundary,'Content-Type: text/plain; charset=UTF-8','',TEST_BODY,'--'+boundary+'--',''].join('\r\n');
 const file=await remote('upload','https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{...h,'Content-Type':'multipart/related; boundary='+boundary},body});
 if(typeof file.id!=='string'||!/^[A-Za-z0-9_-]{1,200}$/.test(file.id))throw {stage:'upload'};
 let read;try{read=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media',{headers:h,redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw {stage:'readback'};}
 if(!read.ok||(await read.text())!==TEST_BODY)throw {stage:'readback'};
}

export default {
 async fetch(request){
  const {id,secret,key}=getConfig();
  if(process.env.VERCEL_ENV!=='production'||!id||!secret||!/^[0-9a-f]{64}$/i.test(key||''))return new Response('Drive enrollment is not configured.',{status:503,headers});
  if(process.env.GOOGLE_DRIVE_CREDENTIAL_BUNDLE){
   const check=new URL(request.url).searchParams.get('verify');
   if(request.method==='GET'&&check&&check.length===48&&eq(createHash('sha256').update(check).digest('hex'),VERIFY_DIGEST)){
    try{await verifyPersisted({id,secret,key});return page('Persistent Drive connection verified','Renewed authorization, private folder, synthetic upload and read-back verified.');}
    catch(e){const stage=['bundle-format','bundle-invalid','refresh','scope','account','folder','privacy','upload','readback'].includes(e?.stage)?e.stage:'unknown';return new Response('Synthetic verification failed: '+stage,{status:502,headers});}
   }
   return page('Drive enrollment already configured','Only an authorized deployment administrator can change the stored credential configuration.');
  }
  const url=new URL(request.url),skey=sessionKey(secret);
  if(request.method==='POST'){
   if(request.headers.get('origin')!==ORIGIN||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||Number(request.headers.get('content-length'))>80||await request.text()!=='action=enroll')return new Response('Invalid enrollment request.',{status:403,headers});
   const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
   const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   auth.search=new URLSearchParams({client_id:id,redirect_uri:REDIRECT,response_type:'code',scope:SCOPE,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',access_type:'offline',prompt:'consent select_account',login_hint:STAFF}).toString();
   return new Response(null,{status:303,headers:{...headers,Location:auth.href,'Set-Cookie':cookie(SESSION,seal({state,verifier,issued:Date.now()},skey,'session'),300)}});
  }
  if(request.method!=='GET')return new Response('Method not allowed.',{status:405,headers});
  if(url.searchParams.has('result')){
   const p=unseal(getCookie(request,RESULT),skey,'result');
   const clear={'Set-Cookie':cookie(RESULT,'',0)};
   if(validSession(p,180000)&&p.status==='success'&&/^v1\.[A-Za-z0-9_-]+$/.test(p.bundle)){
    return page('Drive authorization successful','A limited Google Drive credential has been encrypted by the website server. The private admissions folder is prepared. The raw refresh token is not displayed or retained in the browser.', '<p>Official deployment administrator: copy the encrypted configuration below directly into the Vercel Production sensitive variable <strong>GOOGLE_DRIVE_CREDENTIAL_BUNDLE</strong>. Do not send it in chat, email, or screenshots.</p><label for="bundle">Encrypted configuration</label><p><textarea id="bundle" readonly rows="9" cols="58">'+p.bundle+'</textarea></p>',clear);
   }
   const messages={'wrong-account':'The designated official admissions account must authorize this connection.','authorization':'Authorization was cancelled or failed.','oauth-state':'The enrollment session expired or was invalid.','token-exchange':'The permanent authorization exchange failed or Google did not issue a refresh token.','account-verification':'The official account could not be verified.','folder-lookup':'The admissions folder could not be checked.','folder-creation':'The private folder could not be created.','folder-privacy':'The folder is not restricted exclusively to the official account; administrator review is required.'};
   return page('Drive enrollment not completed',messages[p?.status]||'No verified enrollment result is available.','',clear);
  }
  if(url.searchParams.has('code')||url.searchParams.has('error')){
   const session=unseal(getCookie(request,SESSION),skey,'session');
   if(!validSession(session)||!eq(session.state,url.searchParams.get('state')))return finish(secret,{status:'oauth-state'});
   if(url.searchParams.has('error'))return finish(secret,{status:'authorization'});
   const code=url.searchParams.get('code');if(!code||code.length>4096)return finish(secret,{status:'authorization'});
   try{
    const token=await remote('token-exchange','https://oauth2.googleapis.com/token',{
     method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams({code,client_id:id,client_secret:secret,redirect_uri:REDIRECT,grant_type:'authorization_code',code_verifier:session.verifier})
    });
    if(typeof token.access_token!=='string'||typeof token.refresh_token!=='string'||String(token.scope||'').trim()!==SCOPE)throw {stage:'token-exchange'};
    const folderId=await prepareFolder(token.access_token);
    const bundle='v1.'+seal({refreshToken:token.refresh_token,folderId,account:STAFF,scope:SCOPE,issued:Date.now()},Buffer.from(key,'hex'),'jamia:drive:credential:v1');
    return finish(secret,{status:'success',bundle});
   }catch(e){return finish(secret,{status:typeof e?.stage==='string'?e.stage:'authorization'});}
  }
  return page('Jamia admissions: permanent Drive authorization','Official admissions account administrator only. This grants the website continuing, limited access to files used with this application. A private folder will be created or reused. No student record is collected in this setup.', '<form method="post"><button name="action" value="enroll" type="submit">Authorize official Drive connection</button></form>',{'Referrer-Policy':'same-origin'});
 }
};
