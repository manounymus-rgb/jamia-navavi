import { getVercelOidcToken } from '@vercel/oidc';

const headers = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};
const expectedHeader = ['Test ID','Status','Mode'];
const syntheticRow = ['TEST-20261223','CONNECTED','Synthetic only'];
const json = (body, status=200) => Response.json(body,{status,headers});
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Jamia | Connection check</title></head><body><main><h1>Admissions connection check</h1><p>Runs a fixed, fictional test entry in the separate Integration Test sheet. No applicant information is accepted and the actual registration form remains disabled.</p><form method="post"><button type="submit" name="mode" value="synthetic-check">Run synthetic connection test</button></form></main></body></html>`;

async function requestJson(stage,url,options={}){
  let response;
  try {
    response=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});
  } catch {
    throw {stage,status:0};
  }
  if(!response.ok) throw {stage,status:response.status};
  try {return await response.json();} catch {throw {stage,status:0};}
}
async function checkConnection(){
  const provider=process.env.JAMIA_ADMISSION_WIF_PROVIDER;
  const account=process.env.JAMIA_ADMISSION_SERVICE_ACCOUNT;
  const sheet=process.env.JAMIA_ADMISSION_TEST_SHEET;
  if(!provider||!account||!sheet||process.env.VERCEL_ENV!=='production') {
    throw {stage:'production-configuration',status:0};
  }
  let subjectToken;
  try {
    subjectToken=await getVercelOidcToken({audience:'https://iam.googleapis.com/'+provider});
  } catch {throw {stage:'vercel-oidc',status:0};}
  const sts=await requestJson('google-token-exchange','https://sts.googleapis.com/v1/token',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
      audience:'//iam.googleapis.com/'+provider,
      scope:'https://www.googleapis.com/auth/cloud-platform',
      requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',
      subjectToken
    })
  });
  if(typeof sts.access_token!=='string') throw {stage:'google-token-exchange',status:0};
  const access=await requestJson('service-account-impersonation',
    'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(account)+':generateAccessToken',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sts.access_token},
      body:JSON.stringify({scope:['https://www.googleapis.com/auth/spreadsheets'],lifetime:'600s'})
    });
  if(typeof access.accessToken!=='string') throw {stage:'service-account-impersonation',status:0};
  const auth={Authorization:'Bearer '+access.accessToken};
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values/';
  const getRange=base+encodeURIComponent("'Integration Test'!A1:C2");
  const target=base+encodeURIComponent("'Integration Test'!A2:C2");
  const existing=await requestJson('test-sheet-read',getRange,{headers:auth});
  if(JSON.stringify(existing.values?.[0])!==JSON.stringify(expectedHeader)) throw {stage:'test-sheet-header',status:0};
  const row=existing.values?.[1]||[];
  if(JSON.stringify(row)===JSON.stringify(syntheticRow)) return {ok:true,mode:'synthetic-only',test:'already-verified'};
  if(row.some(value=>value!=='')) throw {stage:'test-row-not-empty',status:0};
  await requestJson('test-sheet-write',target+'?valueInputOption=RAW',{
    method:'PUT',headers:{...auth,'Content-Type':'application/json'},
    body:JSON.stringify({majorDimension:'ROWS',values:[syntheticRow]})
  });
  const verification=await requestJson('test-sheet-verify',target,{headers:auth});
  if(JSON.stringify(verification.values?.[0])!==JSON.stringify(syntheticRow)) throw {stage:'verification-mismatch',status:0};
  return {ok:true,mode:'synthetic-only',test:'write-and-read-verified'};
}
export default {
  async fetch(request){
    if (process.env.VERCEL_ENV!=='production'||process.env.JAMIA_ADMISSION_TEST_ENABLED!=='true') return json({ok:false,message:'Connection check is disabled.'},404);
    if(request.method==='GET') return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
    if(request.method!=='POST') return json({ok:false},405);
    const origins=new Set(['https://jamia-navavi-preview.vercel.app']);
    for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL]){
      if(host&&/^[a-z0-9.-]+$/i.test(host)) origins.add('https://'+host);
    }
    if(!origins.has(request.headers.get('origin'))) return json({ok:false,message:'Origin rejected.'},403);
    const len=Number(request.headers.get('content-length'));
    if(!Number.isInteger(len)||len<1||len>80||!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return json({ok:false,message:'Only the fixed test action is accepted.'},400);
    if(await request.text()!=='mode=synthetic-check') return json({ok:false,message:'Only the fixed test action is accepted.'},400);
    try {return json(await checkConnection());}
    catch(error){return json({ok:false,mode:'synthetic-only',stage:typeof error?.stage==='string'?error.stage:'internal',status:Number.isInteger(error?.status)?error.status:0},503);}
  }
};
