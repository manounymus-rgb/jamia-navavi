import { createHash } from 'node:crypto';

// Public preview contract: only fixed document selections, programme and a
// random test nonce. No applicant fields, uploaded bytes, or permanent storage.
const COURSES=new Set(['NAVAVI','NAVAVIYYA','JAZARI','HIFZ','DARS']);
const DOCS=['aadhaar','birth','photo'];
const MAX=5*1024*1024;
const SAMPLE_PDF=Buffer.from('%PDF-1.4\n% Fictional document type fixture\n%%EOF\n');
const SAMPLE_PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2j8AAAAASUVORK5CYII=','base64');
const responseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const json=(data,status=200)=>Response.json(data,{status,headers:responseHeaders});
const bad=message=>({ok:false,message});
const exactKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const isPNG=bytes=>bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
const isJPEG=bytes=>bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
const isPDF=bytes=>bytes.length>=5&&bytes.subarray(0,5).equals(Buffer.from('%PDF-'));
export function validateFixture(kind,mime,bytes){
  if(!DOCS.includes(kind)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX)return false;
  if(mime==='image/png')return isPNG(bytes);
  if(mime==='image/jpeg')return isJPEG(bytes);
  if(mime==='application/pdf'&&kind!=='photo')return isPDF(bytes);
  return false;
}
export function evaluatePreview(data){
  if(!exactKeys(data,['mode','course','documents','consent','requestId'])||data.mode!=='synthetic-preview')return bad('This route accepts only synthetic preview requests.');
  if(!COURSES.has(data.course))return bad('Select a valid programme.');
  if(typeof data.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId))return bad('Restart the preview and try again.');
  if(!exactKeys(data.documents,DOCS)||DOCS.some(k=>typeof data.documents[k]!=='boolean'))return bad('Only the generated sample document selections are allowed.');
  if(data.consent!==true)return bad('Confirm that this is a demonstration.');
  if(!data.documents.aadhaar||!data.documents.birth)return bad('Both sample identity documents are required.');
  if(data.course!=='NAVAVIYYA'&&!data.documents.photo)return bad('A sample photograph is required for this programme.');
  for(const kind of DOCS){
    if(!data.documents[kind])continue;
    const mime=kind==='photo'?'image/png':'application/pdf';
    if(!validateFixture(kind,mime,kind==='photo'?SAMPLE_PNG:SAMPLE_PDF))return bad('Sample file validation failed.');
  }
  const suffix=createHash('sha256').update(data.course+':'+data.requestId).digest('hex').slice(0,16).toUpperCase();
  return {ok:true,mode:'synthetic-preview',applicationId:'DEMO-27-'+suffix,course:data.course,photoStatus:data.documents.photo?'sample-validated':'optional-skipped',stored:false};
}
export default {
  async fetch(request){
    if(request.method!=='POST')return json({ok:false,message:'Synthetic preview POST only.'},405);
    const origins=new Set(['https://jamia-navavi-preview.vercel.app']);
    for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL]){
      if(host&&/^[a-z0-9.-]+$/i.test(host))origins.add('https://'+host);
    }
    if(!origins.has(request.headers.get('origin')))return json(bad('Origin rejected.'),403);
    if(!request.headers.get('content-type')?.startsWith('application/json'))return json(bad('Only the fixed preview JSON is accepted.'),415);
    const len=Number(request.headers.get('content-length'));
    if(Number.isFinite(len)&&len>512)return json(bad('Preview payload too large.'),413);
    let data;
    try{const raw=await request.text();if(raw.length>512)return json(bad('Preview payload too large.'),413);data=JSON.parse(raw);}
    catch{return json(bad('Invalid preview request.'),400);}
    const result=evaluatePreview(data);
    return json(result,result.ok?200:422);
  }
};
