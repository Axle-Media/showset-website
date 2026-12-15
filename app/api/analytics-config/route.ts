import {NextRequest, NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export function GET(request:NextRequest){
 // Next standalone may construct nextUrl from its internal bind address.
 // Use the actual HTTP Host, not an arbitrary X-Forwarded-Host supplied by a client.
 const authority=(request.headers.get("host")||"").trim().toLowerCase();
 const host=authority.replace(/:(?:80|443)$/,"");
 const production=host==='showset.co.za'||host==='www.showset.co.za';
 const preview=host==='showset-web-production.up.railway.app';
 const candidate=production?process.env.GA4_MEASUREMENT_ID:preview?process.env.GA4_PREVIEW_MEASUREMENT_ID:'';
 const measurementId=/^G-[A-Z0-9]{4,20}$/.test(candidate||'')?candidate:null;
 return NextResponse.json({measurementId,pixelId:production?'2678459872671253':null},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
}
