# Technical debt (security)

| Item | Risk | Plan |
|------|------|------|
| Supabase session in localStorage (browser client) | XSS token theft | Migrate admin to HttpOnly cookie session (`@supabase/ssr`) |
| CSP still allows `unsafe-inline` scripts | XSS impact | Nonce-based CSP report-only → enforce |
| Soft deletes not on all tables | Recovery gaps | Add `deleted_at` + trash UI |
| Full ASVS L2 automated suite incomplete | Coverage | Expand Playwright + RLS integration tests |
| Sentry/OpenTelemetry not wired | Blind spots | Add when ops budget allows |
| User data export/delete | GDPR | Ship self-service endpoints |

No silent TODOs: track here with a target date when known.
