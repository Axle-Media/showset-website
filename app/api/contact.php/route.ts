import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { gmailConfig, sendGmail, validMailbox } from '@/lib/gmail-transport';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };
const respond = (status: number, code: string, ok = false) => NextResponse.json({ ok, code }, { status, headers });
const buckets = new Map<string, { start: number; count: number }>();
const hour = 3600000;
const maxBodyBytes = 32768;
let activeSends=0;
const maxActiveSends=4;
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
type Delivery = Awaited<ReturnType<typeof sendGmail>>;
const submissions = new Map<string,{hash:string;until:number;result:Promise<Delivery>}>();
function permit(key: string, limit: number) {
  const now = Date.now();
  for (const [k, v] of buckets) if (now - v.start >= hour) buckets.delete(k);
  const v = buckets.get(key) || { start: now, count: 0 };
  if (v.count >= limit || buckets.size >= 10000) return false;
  v.count++;
  buckets.set(key, v);
  return true;
}
export function GET() { return respond(405, 'method_not_allowed'); }
export async function POST(request: NextRequest) {
  const origins = new Set(['https://showset.co.za', 'https://www.showset.co.za', 'https://showset-web-production.up.railway.app']);
  if (process.env.RAILWAY_PUBLIC_DOMAIN) origins.add('https://' + process.env.RAILWAY_PUBLIC_DOMAIN);
  if (request.headers.get('sec-fetch-site') === 'cross-site' || !origins.has(request.headers.get('origin') || '')) return respond(403, 'invalid_origin');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return respond(415, 'invalid_content_type');
  if (Number(request.headers.get('content-length') || 0) > maxBodyBytes || !request.body) return respond(413, 'invalid_payload_size');
  let data: Record<string, unknown>;
  const reader = request.body.getReader();
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;void reader.cancel().catch(()=>{});},6000);
  try {
    const decoder = new TextDecoder();
    let size = 0, raw = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) return respond(408,'request_timeout');
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) { await reader.cancel(); return respond(413, 'invalid_payload_size'); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return respond(400, 'invalid_payload');
  } catch { return respond(timedOut?408:400, timedOut?'request_timeout':'invalid_json'); }
  finally { clearTimeout(timer); }
  const limits = { name:120, email:254, message:5000, company:160, type:120, date:120, budget:120, website:300 };
  const fields: Record<string,string> = {};
  for (const [key, limit] of Object.entries(limits)) {
    const value = data[key] ?? '';
    if (typeof value !== 'string' || value.trim().length > limit) return respond(422, 'invalid_field');
    fields[key] = value.trim();
  }
  if (fields.website) return respond(200, 'filtered');
  if (fields.name.length < 2 || fields.message.length < 3 || !validMailbox(fields.email) ||
      /[\x00-\x1f\x7f]/.test(fields.name + fields.email + fields.company + fields.type + fields.date + fields.budget)) return respond(422, 'validation_failed');
  const rawIdempotencyKey=request.headers.get('idempotency-key')||'';
  const idempotencyKey=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(rawIdempotencyKey)?rawIdempotencyKey:'';
  const config=gmailConfig();
  if (!config) return respond(503, 'mail_transport_unconfigured');
  const now=Date.now();
  for(const [k,v] of submissions)if(v.until<=now)submissions.delete(k);
  const hash=createHash('sha256').update(JSON.stringify(fields)).digest('hex');
  const existing=idempotencyKey?submissions.get(idempotencyKey):undefined;
  if(existing){
    if(existing.hash!==hash)return respond(409,'idempotency_conflict');
    const result=await existing.result;
    return result.ok?respond(200,'accepted_for_delivery',true):respond(503,'mail_transport_failed');
  }
  const forwarded=request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'';
  const real=request.headers.get('x-real-ip')||'';
  const ip=isIP(forwarded)?forwarded:isIP(real)?real:'unknown';
  // IP metadata alone is not an authentication boundary. Combine with a
  // sender-address hash, bounded global budget and concurrency limit.
  if(activeSends>=maxActiveSends || !permit('ip:'+digest(ip),6) || !permit('sender:'+digest(fields.email.toLowerCase()),6) || !permit('global',60)) return respond(429,'rate_limited');
  const body = ['New enquiry submitted through the Showset website', '', 'Name: ' + fields.name, 'Email: ' + fields.email, 'Company / organisation: ' + fields.company, 'What we are making: ' + fields.type, 'Event or launch date: ' + fields.date, 'Rough budget: ' + fields.budget, '', 'The idea:', fields.message, '', 'Submitted through showset.co.za/contact/'].join('\n');
  const id=idempotencyKey||randomUUID();
  // Keep a bounded process-local record. Gmail does not guarantee API
  // idempotency; ambiguous responses are held rather than automatically resent.
  activeSends++;
  const resultPromise=sendGmail(config,fields.email,body,id).finally(()=>{activeSends--});
  const record={hash,until:now+hour,result:resultPromise};
  if(idempotencyKey&&submissions.size<10000)submissions.set(idempotencyKey,record);
  const result=await resultPromise;
  if(result.ok){
    record.until=Date.now()+24*hour;
    console.info('SHOWSET contact: gmail_accepted');
    return respond(200,'accepted_for_delivery',true);
  }
  if(!result.uncertain&&submissions.get(idempotencyKey)===record)submissions.delete(idempotencyKey);
  console.warn('SHOWSET contact: '+result.code);
  return respond(503,'mail_transport_failed');
}
