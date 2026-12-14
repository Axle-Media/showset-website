# SHOWSET launch readiness and recovery
Status: candidate release only. Do not migrate DNS until the acceptance workflow and production smoke tests have passed.

## Release gate
- Keep the approved visuals, motion, navigation and content model. No change to main, xneelo, Axle One or Mahzya.
- Use the exact successful GitHub SHA on the Railway service; do not deploy a moving branch head.
- Run the Railway public acceptance workflow: dependency audit (moderate/high/critical gate), Gmail mock transport, Docker build, API validation, analytics privacy, normal-motion hard-refresh, all 14 public routes, axe WCAG checks and Lighthouse template baselines.
- Inspect qa-results/launch reports, including CSP violations; the workflow fails on serious or critical automated accessibility findings. Resolve functional issues before release. Lighthouse scores are lab measurements, not real-user Core Web Vitals or guaranteed targets.
- Keep the CSP in report-only mode until normal interactions and real consented GA4 have been tested. Inline scripts/styles remain allowed because the approved static render and animation runtime require them; this is not strict CSP enforcement.
- Enable Railway deployment healthcheck at /api/health/ (120 seconds). It checks service liveness, not external mail delivery. Keep a previously successful deployment available for rollback.

## Operational monitoring
- Railway service: showset-web (SHOWSET project), preview https://showset-web-production.up.railway.app/.
- Check deployment status, CPU/memory trends, HTTP 5xx and sanitised runtime log codes. Contact transport logs only a delivery result code: gmail_accepted, gmail_auth_failed, gmail_send_http_*, gmail_send_uncertain, gmail_receipt_missing.
- Treat any unexpected transport failure as actionable; verify Google Workspace token/configuration directly in Railway without printing credentials. A liveness success is not evidence that mail arrived.
- A successful Gmail acceptance is not a delivery guarantee. Send one labelled manual test from the actual website with an independent reply-to address and confirm inbox arrival and reply-to.
- In-memory rate and idempotency limits are intentionally bounded; they reset on process restart and do not coordinate between replicas. Run a single replica until durable state is introduced. Do not claim cross-restart deduplication. Escalate to persistent storage only if measured abuse or business needs justify it.
- Do not log form contents, raw credentials or full visitor URL query strings.

## GA4
- Production ID is configured as a server-side variable. Preview has no production analytics ID; no Google traffic before consent.
- Confirm enhanced measurement automatic pageviews/interactions are disabled as appropriate; mark generate_lead as a key event. Verify DebugView/Realtime once canonical host is live. No paid tools needed.
- Approved campaign source: google, bing, facebook, instagram, linkedin, youtube, tiktok, newsletter, email, whatsapp, showset, axle-media.
- Approved campaign medium: organic, social, paid-social, cpc, paid-search, email, referral, qr, display.
- Approved campaign name: showset-launch, website-launch, brand-awareness, events, creative, digital, production, year-end, always-on.
- Example: https://showset.co.za/?utm_source=linkedin&utm_medium=social&utm_campaign=showset-launch
- Unknown values, utm_content, utm_term, click IDs and arbitrary queries are deliberately excluded. Extend the exact non-personal taxonomy for future campaigns. No user identity or form field values may be sent.
- Verify acceptance, rejection and withdrawal; validate actual Google network payloads and conversions, not only mocked dataLayer events.

## DNS and SSL cutover
1. Export the current xneelo DNS zone and save the previous web A/AAAA/CNAME values; retain the old website package and hosting until cutover is verified.
2. Record the current Railway release and deployment ID. Add Railway ownership TXT values shown in the Railway domain panel; verify exact values before editing DNS.
3. Confirm the DNS provider supports apex ALIAS/ANAME/CNAME flattening while preserving Google Workspace MX and TXT records. If not, plan a supported apex setup before changing records. Do not replace an apex with an ordinary conflicting CNAME.
4. Change only web traffic records for apex and www when ready; preserve MX, SPF, DKIM, DMARC and other unrelated records. Verify certificate issuance, HTTPS and www redirect to apex.
5. Check home, Studio, all four services, work, case studies, contact, legal pages, release marker, robots.txt, sitemap.xml and security headers at the canonical HTTPS domain. Confirm preview noindex and public indexability.
6. Test actual form delivery, analytics consent and GA4 conversion; use mobile Safari on a physical iPhone. Submit sitemap to Search Console and Bing only after canonical HTTPS checks pass. Request indexing; do not promise search/AI ranking or inclusion.

## Recovery
- Application regression: use Railway deployment history to roll back to the last known-good exact release. Prior verified release: 1788b9ca888b0869671231700e158b89a8e972b7. Validate /release.json/, home, Studio and contact API after rollback.
- Domain/SSL issue: restore only the previous web DNS records if necessary, not Google Workspace records. DNS propagation may delay recovery. Confirm the old xneelo website and mail function before retiring hosting.
- Gmail delivery issue: keep direct email/telephone/WhatsApp available, inspect sanitised transport logs, rotate/restore only relevant Google Workspace credentials if necessary. Never blindly resend uncertain submissions.
- Analytics issue: remove or unset only GA4_MEASUREMENT_ID with controlled deploy, leaving Gmail configuration intact.
- HSTS is initially one day, no includeSubDomains or preload; extend only after SSL and rollback are stable.
- No new paid services authorised. GitHub Actions may consume existing plan minutes; Railway health checks and metrics are native features. Pro-only Railway metric monitors are not required.
