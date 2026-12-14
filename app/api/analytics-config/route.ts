import {NextRequest, NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export function GET(request:NextRequest){
 const host=request.nextUrl.hostname.toLowerCase();
 const production=host==='showset.co.za'||host==='www.showset.co.za';
 const preview=host==='showset-web-production.up.railway.app';
 const candidate=production?process.env.GA4_MEASUREMENT_ID:preview?process.env.GA4_PREVIEW_MEASUREMENT_ID:'';
 const measurementId=/^G-[A-Z0-9]{4,20}$/.test(candidate||'')?candidate:null;
 return NextResponse.json({measurementId},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
}
