import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };
const respond = (status: number, code: string, ok = false) => NextResponse.json({ ok, code }, { status, headers });
const buckets = new Map<string, { start: number; count: number }>();
const hour = 3600000;
const maxBodyBytes = 32768;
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
  const origins = new Set(['https://showset.co.za', 'https://www.showset.co.za']);
  if (process.env.RAILWAY_PUBLIC_DOMAIN) origins.add('https://' + process.env.RAILWAY_PUBLIC_DOMAIN);
  if (!origins.has(request.headers.get('origin') || '')) return respond(403, 'invalid_origin');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return respond(415, 'invalid_content_type');
  if (Number(request.headers.get('content-length') || 0) > maxBodyBytes || !request.body) return respond(413, 'invalid_payload_size');
  let data: Record<string, unknown>;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0, raw = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) { await reader.cancel(); return respond(413, 'invalid_payload_size'); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return respond(400, 'invalid_payload');
  } catch { return respond(400, 'invalid_json'); }
  const limits = { name:120, email:254, message:5000, company:160, type:120, date:120, budget:120, website:300 };
  const fields: Record<string,string> = {};
  for (const [key, limit] of Object.entries(limits)) {
    const value = data[key] ?? '';
    if (typeof value !== 'string' || value.trim().length > limit) return respond(422, 'invalid_field');
    fields[key] = value.trim();
  }
  if (fields.website) return respond(200, 'filtered');
  if (fields.name.length < 2 || fields.message.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) ||
      /[\x00-\x1f\x7f]/.test(fields.name + fields.email + fields.company + fields.type + fields.date + fields.budget)) return respond(422, 'validation_failed');
  const rawIdempotencyKey=request.headers.get('idempotency-key')||'';
  const idempotencyKey=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(rawIdempotencyKey)?rawIdempotencyKey:'';
  const key = process.env.RESEND_API_KEY;
  if (!key) return respond(503, 'mail_transport_unconfigured');
  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
  if (!permit('ip:' + ip, 6) || !permit('global', 60)) return respond(429, 'rate_limited');
  const body = ['New enquiry submitted through the SHOWSET website', '', 'Name: ' + fields.name, 'Email: ' + fields.email, 'Company / organisation: ' + fields.company, 'What we are making: ' + fields.type, 'Event or launch date: ' + fields.date, 'Rough budget: ' + fields.budget, '', 'The idea:', fields.message, '', 'Submitted through showset.co.za/contact/'].join('\n');
  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(idempotencyKey?{'Idempotency-Key':'showset-contact/'+idempotencyKey}:{}) },
      body: JSON.stringify({ from: 'SHOWSET Website <no-reply@showset.co.za>', to: ['hello@showset.co.za'], reply_to: fields.email, subject: 'New SHOWSET website enquiry', text: body }),
      signal: AbortSignal.timeout(12000)
    });
    if (!result.ok) return respond(503, 'mail_transport_failed');
    const receipt = await result.json();
    if (!receipt?.id) return respond(503, 'mail_transport_failed');
    return respond(200, 'accepted_for_delivery', true);
  } catch { return respond(503, 'mail_transport_failed'); }
}
