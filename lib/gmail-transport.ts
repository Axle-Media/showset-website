// Server-only Gmail transport: credentials never enter the browser or logs.
type Config = { clientId: string; clientSecret: string; refreshToken: string; sender: string };
const mailbox = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/;
export const validMailbox = (value: string) => value.length <= 254 && mailbox.test(value);
export function gmailConfig(env = process.env): Config | null {
 const clientId=env.GMAIL_CLIENT_ID?.trim(),clientSecret=env.GMAIL_CLIENT_SECRET?.trim(),refreshToken=env.GMAIL_REFRESH_TOKEN?.trim(),sender=env.GMAIL_SENDER_EMAIL?.trim();
 return clientId&&clientSecret&&refreshToken&&sender&&validMailbox(sender)&&sender.toLowerCase().endsWith('@showset.co.za')?{clientId,clientSecret,refreshToken,sender}:null;
}
export function buildMessage(sender: string, replyTo: string, body: string, id: string) {
 if(!validMailbox(sender)||!validMailbox(replyTo)||!(/^[a-f0-9-]{36}$/i.test(id))) throw new Error('invalid_mail_headers');
 const encoded=Buffer.from(body.replace(/\r\n|\r|\n/g,'\r\n'),'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n')||'';
 const mime=['From: SHOWSET Website <'+sender+'>','To: hello@showset.co.za','Reply-To: '+replyTo,'Subject: New SHOWSET website enquiry','Date: '+new Date().toUTCString(),'Message-ID: <'+id+'@showset.co.za>','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',encoded,''].join('\r\n');
 return Buffer.from(mime,'utf8').toString('base64url');
}
let cached: {token:string; expires:number; config:Config} | undefined;
let refreshing: Promise<string> | undefined;
async function accessToken(config:Config, request:typeof fetch) {
 if(cached&&cached.expires>Date.now()+60000&&cached.config.clientId===config.clientId&&cached.config.refreshToken===config.refreshToken)return cached.token;
 if(refreshing)return refreshing;
 refreshing=(async()=>{
  const response=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,refresh_token:config.refreshToken,grant_type:'refresh_token'}),signal:AbortSignal.timeout(5000),cache:'no-store'});
  if(!response.ok)throw new Error('gmail_token_http_'+response.status);
  const data=await response.json();
  if(typeof data.access_token!=='string'||!data.access_token)throw new Error('gmail_token_missing');
  cached={token:data.access_token,expires:Date.now()+Math.max(0,Number(data.expires_in)||0)*1000,config};
  return data.access_token as string;
 })();
 try{return await refreshing}finally{refreshing=undefined}
}
export async function sendGmail(config:Config, replyTo:string, body:string, id:string, request:typeof fetch=fetch): Promise<{ok:boolean; uncertain:boolean; code:string}> {
 let token:string;
 try{token=await accessToken(config,request)}catch{ return {ok:false,uncertain:false,code:'gmail_auth_failed'} }
 try{
  const response=await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({raw:buildMessage(config.sender,replyTo,body,id)}),signal:AbortSignal.timeout(9000),cache:'no-store'});
  if(response.status===401)cached=undefined;
  if(!response.ok)return {ok:false,uncertain:response.status>=500,code:'gmail_send_http_'+response.status};
  const data=await response.json();
  if(typeof data.id!=='string'||!data.id)return {ok:false,uncertain:true,code:'gmail_receipt_missing'};
  return {ok:true,uncertain:false,code:'gmail_accepted'};
 }catch{return {ok:false,uncertain:true,code:'gmail_send_uncertain'}}
}
