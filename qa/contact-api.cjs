const assert=require('node:assert/strict');
const base=process.env.SHOWSET_BASE_URL||'http://127.0.0.1:3000';
const endpoint=base+'/api/contact.php/';
const headers={Origin:'https://showset.co.za','Content-Type':'application/json'};
const body={name:'QA test',email:'qa@example.com',message:'Synthetic validation fixture only'};
(async()=>{
 const request=(payload,h=headers)=>fetch(endpoint,{method:'POST',headers:h,body:typeof payload==='string'?payload:JSON.stringify(payload)});
 const expect=async(label,res,status,code)=>{
  assert.equal(res.status,status,label);
  const data=await res.json();
  assert.equal(data.code,code,label);
  assert.equal(data.ok,false,label);
  assert.match(res.headers.get('cache-control')||'',/no-store/);
  console.log('PASS '+label);
 };
 await expect('GET rejected',await fetch(endpoint),405,'method_not_allowed');
 await expect('untrusted origin rejected',await request(body,{...headers,Origin:'https://example.com'}),403,'invalid_origin');
 await expect('lookalike preview rejected',await request(body,{...headers,Origin:'https://showset-web-production.up.railway.app.example.com'}),403,'invalid_origin');
 await expect('exact Railway origin accepted for validation',await request({}, {...headers,Origin:'https://showset-web-production.up.railway.app'}),422,'validation_failed');
 await expect('cross-site browser request rejected',await request(body,{...headers,'Sec-Fetch-Site':'cross-site'}),403,'invalid_origin');
 await expect('wrong content type rejected',await request(body,{...headers,'Content-Type':'text/plain'}),415,'invalid_content_type');
 await expect('invalid JSON rejected',await request('{'),400,'invalid_json');
 await expect('oversize rejected',await request({message:'a'.repeat(33000)}),413,'invalid_payload_size');
 await expect('missing fields rejected',await request({}),422,'validation_failed');
 await expect('injection rejected',await request({...body,name:'QA\nInjection'}),422,'validation_failed');
 await expect('honeypot rejected',await request({...body,website:'bot'}),200,'filtered');
 // Only run the transport-unconfigured assertion on the local, secret-free
 // CI container. Never submit a valid test enquiry to a public deployment.
 if(/^http:\/\/127\.0\.0\.1:\d+$/.test(base))await expect('unconfigured transport fails safely',await request(body),503,'mail_transport_unconfigured');
})().catch(error=>{console.error(error);process.exitCode=1});
