import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export function GET(){
 // Liveness only, not proof of Google Workspace delivery or database health.
 // No configuration, environment variables, customer data or credentials.
 return NextResponse.json({status:"ok"},{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
}
