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
// Temporary, narrowly scoped initialization for the explicitly approved programme sheet.
const setupTicketHash='13e2588a200a5f85ecc571e67d25f0bf6124598f9f7c5f2ceb2b0808664392b0';
const setupDeadline=1798154098512;
let setupTask=null;
function validSetupTicket(t){return typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)&&Date.now()<setupDeadline&&createHash('sha256').update(t).digest('hex')===setupTicketHash;}
async function initializeApprovedSheet(){
 const c=config();if(!c||c.approved.length||c.sheet!=='13x1EN4i__gFetI-XgBKlEUrZVAm4byBnLzaswSvgLCE')return 'setup_disabled';
 const event=events.find(e=>e.id==='tibyan-madrasa-2027');
 let ctx;try{ctx=await context(c);}catch{return 'permissions_pending';}
 const write=(url,body)=>remote(url,{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
 let headerAction='existing';
 try{
  const meta=await remote(ctx.spreadsheet+'?fields='+encodeURIComponent('sheets(properties(sheetId,title,sheetType,gridProperties),merges)'),{headers:ctx.auth});
  const sheets=meta.sheets;if(!Array.isArray(sheets))return 'metadata_pending';
  const found=sheets.find(t=>t.properties?.title===event.tab);
  const values=columns.map(stringValue=>({userEnteredValue:{stringValue}}));
  const headerRequest=(sheetId)=>({updateCells:{range:{sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:columns.length},rows:[{values}],fields:'userEnteredValue'}});
  if(!found){
   const used=new Set(sheets.map(t=>t.properties?.sheetId));let sheetId=20270125;while(used.has(sheetId))sheetId++;
   await write(ctx.spreadsheet+':batchUpdate',{requests:[{addSheet:{properties:{sheetId,title:event.tab,gridProperties:{rowCount:1000,columnCount:26,frozenRowCount:1}}}},headerRequest(sheetId)]});
   headerAction='new_tab';
  }else{
   if(found.properties.sheetType!=='GRID'||found.properties.gridProperties?.columnCount<columns.length||found.properties.gridProperties?.rowCount<2)return 'header_requires_manual_review';
   const read=await remote(ctx.spreadsheet+'?ranges='+range(event,'A1:M1')+'&fields='+encodeURIComponent('sheets(properties(sheetId),data(rowData(values(userEnteredValue,dataValidation,chipRuns))) )'.replace(/ /g,'')),{headers:ctx.auth});
   const target=read.sheets?.find(t=>t.properties?.sheetId===found.properties.sheetId);
   if(!target)return 'header_requires_manual_review';
   const cells=target.data?.[0]?.rowData?.[0]?.values||[];
   const actual=columns.map((_,i)=>cells[i]?.userEnteredValue?.stringValue??null);
   if(JSON.stringify(actual)!==JSON.stringify(columns)){
    if(cells.some(cell=>cell.userEnteredValue||cell.dataValidation||cell.chipRuns?.length)||found.merges?.some(m=>m.startRowIndex<1&&m.endRowIndex>0&&m.startColumnIndex<columns.length&&m.endColumnIndex>0))return 'header_requires_manual_review';
    await write(ctx.spreadsheet+':batchUpdate',{requests:[headerRequest(found.properties.sheetId)]});
    headerAction='empty_header_initialized';
   }
  }
  await ready(ctx,event);
 }catch{return 'header_initialization_unconfirmed';}
 // Exercise the same RAW append path with a fictional record, verify it, and clear only that exact synthetic record.
 const requestId='00000000-0000-4000-8000-000000000001';
 const v=validate({event:event.id,requestId,name:'SYNTHETIC SETUP TEST',dob:'2018-01-02',madrasa:'TEST ONLY',guardian:'TEST ONLY',phone:'6000000000',address:'FICTIONAL TEST ADDRESS',district:'TEST DISTRICT',state:'TEST STATE',consent:true,website:''},event);
 const row=registrationRow(v,event);
 let updatedRange;
 try{
  const result=await appendRow(ctx,event,row);updatedRange=result.updates?.updatedRange;
  const m=typeof updatedRange==='string'?updatedRange.match(/^'?TIBYAN Madrasa 2027'?!A([2-9][0-9]*|1[0-9]+):M([2-9][0-9]*|1[0-9]+)$/):null;
  if(result.updates?.updatedRows!==1||!m||m[1]!==m[2])return 'test_append_unconfirmed';
  const cells='A'+m[1]+':M'+m[1];
  const got=await remote(ctx.base+range(event,cells)+'?valueRenderOption=UNFORMATTED_VALUE',{headers:ctx.auth});
  if(JSON.stringify(got.values?.[0])!==JSON.stringify(row))return 'test_readback_mismatch';
  await write(ctx.base+range(event,cells)+':clear',{});
  const cleared=await remote(ctx.base+range(event,cells)+'?valueRenderOption=FORMULA',{headers:ctx.auth});
  if(cleared.values?.some(r=>r.some(x=>x!==''&&x!==null)))return 'test_cleanup_unconfirmed';
  await ready(ctx,event);
  return 'verified_and_test_cleared:'+headerAction;
 }catch{return 'test_or_cleanup_unconfirmed';}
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
function registrationRow(v,event){return [v.id,new Date().toISOString(),event.id,v.name,v.age,'Cutoff confirmed',v.madrasa,v.guardian,v.phone,v.address,'Adult parent/legal guardian — self-declared consent',v.district,v.state];}
async function appendRow(ctx,event,row){return remote(ctx.base+range(event,'A1:M1')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers:{...ctx.auth,'Content-Type':'application/json'},body:JSON.stringify({majorDimension:'ROWS',values:[row]})});}
const pending=new Set();
export default {async fetch(request){
 if(request.method==='GET'){
   const query=new URL(request.url).searchParams;
   if(query.get('check')==='initialize'){
    if(!validSetupTicket(query.get('ticket')))return json({ok:false},404);
    if(!setupTask)setupTask=initializeApprovedSheet().catch(()=> 'initialization_unconfirmed');
    return json({ok:true,setup:await setupTask});
   }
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
   const row=registrationRow(v,event);
   const saved=await appendRow(ctx,event,row);
   if(saved.updates?.updatedRows!==1)throw new Error('Submission not confirmed');
   return json({ok:true,reference:v.id});
 }catch{return json({ok:false,message:'Submission could not be confirmed. If you already submitted, please contact the organisers before sending another application.'},503);}
 finally{pending.delete(lock);}
}};
