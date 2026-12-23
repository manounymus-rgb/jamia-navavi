// Temporary, fixed-data Google Drive connectivity test.
// It accepts no applicant data, does not persist OAuth tokens, and cannot
// enable registration or document collection.
import { randomBytes, createHash, createCipheriv, createDecipheriv, timingSafeEqual } from 'node:crypto';

const ORIGIN = 'https://jamia-navavi-preview.vercel.app';
const PATH = '/api/admissions-drive-callback';
const REDIRECT = ORIGIN + PATH;
const STAFF = 'jamiaadmissions27@gmail.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE = 'Jamia - Synthetic Drive Connection Test.txt';
const CONTENT = 'Jamia admissions integration test. Fictional data only. No applicant information.\n';
const COOKIE = '__Host-jamia-drive-test';
const RESULT_COOKIE = '__Host-jamia-drive-result';
const TIMEOUT = 300000;
const headers = {
  'Cache-Control':'no-store', 'Pragma':'no-cache', 'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'",
};
const credentials = () => ({
  id:process.env.GOOGLE_DRIVE_CLIENT_ID,
  secret:process.env.GOOGLE_DRIVE_CLIENT_SECRET
});
const key = secret => createHash('sha256').update('jamia-drive-test-v1:'+secret).digest();
function seal(payload,secret){
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key(secret),iv);
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(payload)),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url');
}
function unseal(value,secret){
  try{
    if(!value||value.length>1800) return null;
    const b=Buffer.from(value,'base64url');
    if(b.length<29) return null;
    const decipher=createDecipheriv('aes-256-gcm',key(secret),b.subarray(0,12));
    decipher.setAuthTag(b.subarray(12,28));
    const p=JSON.parse(Buffer.concat([decipher.update(b.subarray(28)),decipher.final()]).toString('utf8'));
    return p&&Number.isFinite(p.issued)&&p.issued<=Date.now()&&Date.now()-p.issued<=TIMEOUT?p:null;
  }catch{return null;}
}
const getCookie=(request,name)=>{
  const matches=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'='));
  return matches.length===1?matches[0].slice(name.length+1):null;
};
const setCookie=(name,value,age)=>name+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax';
function equal(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length&&timingSafeEqual(x,y);
}
function page(title,description,form=false,extraHeaders={}){
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title></head><body><main><h1>'+title+'</h1><p>'+description+'</p>'+(form?'<form method="post"><button name="action" value="test" type="submit">Authorize synthetic Drive test</button></form>':'')+'<p>Real admission submissions and document uploads remain disabled.</p></main></body></html>';
  return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8',...extraHeaders}});
}
async function remote(stage,url,options={},asText=false){
  let r;
  try {r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});}
  catch {throw {stage};}
  if(!r.ok) throw {stage};
  try{return asText?await r.text():await r.json();}catch{throw {stage};}
}
function result(secret,status){
  const h=new Headers({...headers,Location:REDIRECT+'?result=1'});
  h.append('Set-Cookie',setCookie(COOKIE,'',0));
  h.append('Set-Cookie',setCookie(RESULT_COOKIE,seal({status,issued:Date.now()},secret),180));
  return new Response(null,{status:303,headers:h});
}
async function testDrive(accessToken){
  const auth={Authorization:'Bearer '+accessToken};
  const about=await remote('account-verification','https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:auth});
  if(typeof about.user?.emailAddress!=='string'||about.user.emailAddress.toLowerCase()!==STAFF) throw {stage:'wrong-account'};
  const query=new URLSearchParams({
    q:"trashed = false and name = '"+FILE+"' and appProperties has { key='jamiaSyntheticTest' and value='20261223' }",
    spaces:'drive',fields:'files(id),nextPageToken',pageSize:'10'
  });
  const existing=await remote('test-file-lookup','https://www.googleapis.com/drive/v3/files?'+query,{headers:auth});
  let id=existing.files?.[0]?.id;
  if(!id){
    const boundary='jamia_'+randomBytes(18).toString('hex');
    const metadata={name:FILE,mimeType:'text/plain',appProperties:{jamiaSyntheticTest:'20261223'}};
    const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n'+CONTENT+'\r\n--'+boundary+'--\r\n';
    const created=await remote('test-file-write','https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{
      method:'POST',headers:{...auth,'Content-Type':'multipart/related; boundary='+boundary},body
    });
    id=created.id;
  }
  if(typeof id!=='string'||!id) throw {stage:'test-file-write'};
  const contents=await remote('test-file-read','https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media',{headers:auth},true);
  if(contents!==CONTENT)throw {stage:'test-file-content'};
}
export default {
  async fetch(request){
    const {id,secret}=credentials();
    if(process.env.VERCEL_ENV!=='production'||!id||!secret) return new Response('Drive test is not configured.',{status:503,headers});
    const url=new URL(request.url);
    if(request.method==='POST'){
      if(request.headers.get('origin')!==ORIGIN||
        !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||
        Number(request.headers.get('content-length'))>80||
        await request.text()!=='action=test')return new Response('Invalid test request.',{status:403,headers});
      const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
      const challenge=createHash('sha256').update(verifier).digest('base64url');
      const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
      auth.search=new URLSearchParams({client_id:id,redirect_uri:REDIRECT,response_type:'code',scope:SCOPE,state,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',prompt:'select_account consent',login_hint:STAFF}).toString();
      return new Response(null,{status:303,headers:{...headers,Location:auth.href,'Set-Cookie':setCookie(COOKIE,seal({state,verifier,issued:Date.now()},secret),300)}});
    }
    if(request.method!=='GET')return new Response('Method not allowed.',{status:405,headers});
    if(url.searchParams.has('result')){
      const record=unseal(getCookie(request,RESULT_COOKIE),secret);
      const clear={'Set-Cookie':setCookie(RESULT_COOKIE,'',0)};
      if(record?.status==='success')return page('Google Drive connection verified','A fixed fictional text file was uploaded and read back successfully. No reusable account token was retained.',false,clear);
      const stages={'wrong-account':'Please ask the official admissions account administrator to use the designated account.','authorization':'Authorization was cancelled or failed.','oauth-state':'The test session expired or was invalid.','token-exchange':'Google did not accept the authorization exchange.','account-verification':'Account verification failed.','test-file-lookup':'Could not look up the synthetic test file.','test-file-write':'Could not create the synthetic file.','test-file-read':'Could not read the synthetic file.','test-file-content':'The synthetic file did not match.'};
      return page('Drive test not completed',stages[record?.status]||'No verified result is available.',false,clear);
    }
    if(url.searchParams.has('code')||url.searchParams.has('error')){
      const session=unseal(getCookie(request,COOKIE),secret);
      if(!session||!equal(session.state,url.searchParams.get('state')))return result(secret,'oauth-state');
      if(url.searchParams.has('error'))return result(secret,'authorization');
      const code=url.searchParams.get('code');
      if(!code||code.length>4096)return result(secret,'authorization');
      try{
        const token=await remote('token-exchange','https://oauth2.googleapis.com/token',{
          method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
          body:new URLSearchParams({code,client_id:id,client_secret:secret,redirect_uri:REDIRECT,grant_type:'authorization_code',code_verifier:session.verifier})
        });
        if(typeof token.access_token!=='string'||!String(token.scope||'').split(' ').includes(SCOPE))throw {stage:'token-exchange'};
        await testDrive(token.access_token);
        return result(secret,'success');
      }catch(e){return result(secret,typeof e?.stage==='string'?e.stage:'authorization');}
    }
    return page('Jamia admissions: Drive connection test','Official admissions staff only. Authorize a limited, one-time Drive test to write a fictional text file. No actual document or applicant details can be entered here.',true,{'Referrer-Policy':'same-origin'});
  }
};
