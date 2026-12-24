import { getVercelOidcToken } from '@vercel/oidc';
import { createHash } from 'node:crypto';
import { events, headers as columns, todayIST, validate } from '../lib/programme-catalog.mjs';

const ORIGIN='https://jamia-navavi-preview.vercel.app';
const responseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin'};
const json=(body,status=200)=>Response.json(body,{status,headers:responseHeaders});
const publicEvent=({tab,...event})=>event;
const list=(s)=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
function config(){
 const sheet=process.env.JAMIA_PROGRAMME_SHEET_ID,owner=process.env.JAMIA_PROGRAMME_OWNER_EMAIL?.trim().toLowerCase();
 const provider=process.env.JAMIA_PROGRAMME_WIF_PROVIDER||process.env.JAMIA_ADMISSION_WIF_PROVIDER;
 const account=(process.env.JAMIA_PROGRAMME_SERVICE_ACCOUNT||process.env.JAMIA_ADMISSION_SERVICE_ACCOUNT||'').trim().toLowerCase();
 const editors=list(process.env.JAMIA_PROGRAMME_APPROVED_EDITORS).map(x=>x.toLowerCase());
 const approved=list(process.env.JAMIA_PROGRAMME_OPEN_IDS);
 if(process.env.VERCEL_ENV!=='production'||!sheet||sheet===process.env.JAMIA_ADMISSION_TEST_SHEET||!provider||!account||!owner||owner===account||!/^[-\w]{15,}$/.test(sheet)||![owner,account,...editors].every(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))||new Set([owner,account,...editors]).size!==editors.length+2)return null;
 return {sheet,owner,provider,account,editors,approved};
}
function canOpen(c,event){return !!c&&c.approved.includes(event.id)&&todayIST()<=event.end;}
async function remote(url,opts={}){
 const r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Error('Storage request failed');
 return r.json();
}
async function context(c){
 const jwt=await getVercelOidcToken({audience:'https://iam.googleapis.com/'+c.provider});
 const sts=await remote('https://sts.googleapis.com/v1/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grantType:'urn:ietf:params:oauth:grant-type:token-exchange',audience:'//iam.googleapis.com/'+c.provider,scope:'https://www.googleapis.com/auth/cloud-platform',requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:jwt})});
 if(!sts.access_token)throw new Error('Identity unavailable');
 const access=await remote('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(c.account)+':generateAccessToken',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sts.access_token},body:JSON.stringify({scope:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/drive.metadata.readonly'],lifetime:'600s'})});
 if(!access.accessToken)throw new Error('Identity unavailable');
 const auth={Authorization:'Bearer '+access.accessToken};
 const id=encodeURIComponent(c.sheet);
 let p;try{p=await remote('https://www.googleapis.com/drive/v3/files/'+id+'/permissions?fields=permissions(type,role,emailAddress),nextPageToken',{headers:auth});}catch{throw new Error('Sheet access not verified');}
 const ps=p.permissions;
 const expected=new Map([[c.owner,'owner'],[c.account,'writer'],...c.editors.map(email=>[email,'writer'])]);
 if(p.nextPageToken||!Array.isArray(ps))throw new Error('permissions_incomplete');
 if(ps.some(x=>x.type!=='user'))throw new Error('non_individual_sharing');
 if(!ps.some(x=>x.role==='owner'&&x.emailAddress?.toLowerCase()===c.owner))throw new Error('owner_mismatch');
 if(!ps.some(x=>x.role==='writer'&&x.emailAddress?.toLowerCase()===c.account))throw new Error('service_account_not_editor');
 if(ps.length!==expected.size||new Set(ps.map(x=>x.emailAddress?.toLowerCase())).size!==expected.size||ps.some(x=>expected.get(x.emailAddress?.toLowerCase())!==x.role))throw new Error('additional_permissions');
 return {auth,base:'https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values/',spreadsheet:'https://sheets.googleapis.com/v4/spreadsheets/'+id};
}
const range=(event,cells)=>encodeURIComponent("'"+event.tab.replace(/'/g,"''")+"'!"+cells);
async function ready(ctx,event){
 const r=await remote(ctx.base+range(event,'A1:M1'),{headers:ctx.auth});
 if(JSON.stringify(r.values?.[0])!==JSON.stringify(columns))throw new Error('Sheet header not verified');
}
async function setupStatus(){
 const c=config();
 if(!c)return 'configuration_pending';
 if(c.approved.length)return 'setup_disabled';
 let ctx;try{ctx=await context(c);}catch(e){const allowed=['permissions_incomplete','non_individual_sharing','owner_mismatch','service_account_not_editor','additional_permissions'];return e.message==='Sheet access not verified'?'sheet_access_pending':allowed.includes(e.message)?e.message:'identity_pending';}
 const event=events.find(e=>e.id==='tibyan-madrasa-2027');
 try{await ready(ctx,event);return 'header_verified';}catch{return 'header_pending';}
}
let statusCache=null;
async function getStatuses(){
 const c=config();
 const statuses=Object.fromEntries(events.map(e=>[e.id,false]));
 if(!c)return statuses;
 const active=events.filter(e=>canOpen(c,e));if(!active.length)return statuses;
 if(statusCache&&statusCache.until>Date.now())return statusCache.statuses;
 try{const ctx=await context(c);for(const event of active){try{await ready(ctx,event);statuses[event.id]=true;}catch{}}}catch{}
 statusCache={until:Date.now()+15000,statuses};return statuses;
}
const attempts=new Map();
function rateOK(request){
 const now=Date.now();
 for(const [k,v] of attempts){if(v.until<=now)attempts.delete(k);}
 const ip=(request.headers.get('x-vercel-forwarded-for')||'unknown').split(',')[0].trim();
 const key=createHash('sha256').update(ip).digest('hex');
 let a=attempts.get(key);
 if(!a){if(attempts.size>=4000)return false;a={until:now+300000,count:0};attempts.set(key,a);}
 return ++a.count<=8;
}
async function readBounded(req){
 if(Number(req.headers.get('content-length')||0)>8192||!req.body)throw new Error('Invalid request');
 const reader=req.body.getReader();let bytes=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8192){await reader.cancel();throw new Error('Invalid request');}chunks.push(value);}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const pending=new Set();
export default {async fetch(request){
 if(request.method==='GET'){
   if(new URL(request.url).searchParams.get('check')==='setup'&&process.env.JAMIA_PROGRAMME_SETUP_CHECK==='1')return json({ok:true,setup:await setupStatus()});
   const statuses=await getStatuses();
   return json({ok:true,events:events.map(e=>({...publicEvent(e),open:statuses[e.id]===true}))});
 }
 if(request.method!=='POST')return json({ok:false,message:'Method not allowed.'},405);
 if(request.headers.get('origin')!==ORIGIN||!request.headers.get('content-type')?.startsWith('application/json'))return json({ok:false,message:'Request rejected.'},403);
 const c=config();
 if(!c)return json({ok:false,message:'Registration is not open yet. Please check with the organisers.'},503);
 if(!rateOK(request))return json({ok:false,message:'Too many attempts. Please try again later.'},429);
 let data;try{data=await readBounded(request);}catch{return json({ok:false,message:'Invalid form request.'},400);}
 const event=events.find(e=>e.id===data?.event);
 if(!event||!canOpen(c,event))return json({ok:false,message:'Registration is not open for this programme.'},503);
 let v;try{v=validate(data,event);}catch(e){return json({ok:false,message:e.message},400);}
 const lock=event.id+':'+v.id;
 if(pending.has(lock))return json({ok:false,message:'A submission is being processed. Please do not send it again yet.'},409);
 pending.add(lock);
 try{
   const ctx=await context(c);await ready(ctx,event);
   const ids=await remote(ctx.base+range(event,'A2:A'),{headers:ctx.auth});
   if(ids.values?.some(row=>row[0]===v.id))return json({ok:true,reference:v.id});
   const row=[v.id,new Date().toISOString(),event.id,v.name,v.age,'Cutoff confirmed',v.madrasa,v.guardian,v.phone,v.address,'Adult parent/legal guardian — self-declared consent',v.district,v.state];
   const saved=await remote(ctx.base+range(event,'A1:M1')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});
   if(saved.updates?.updatedRows!==1)throw new Error('Submission not confirmed');
   return json({ok:true,reference:v.id});
 }catch{return json({ok:false,message:'Submission could not be confirmed. If you already submitted, please contact the organisers before sending another application.'},503);}
 finally{pending.delete(lock);}
}};
