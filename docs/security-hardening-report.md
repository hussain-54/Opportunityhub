# Security hardening report (Parts 1–12)

## Status by topic

| Topic | Status | Proof |
|-------|--------|-------|
| Private admin path | done | `src/server.ts`, `internal-admin*`, `e2e/admin-path.spec.ts` |
| First super admin bootstrap | done | `009_bootstrap_admin.sql`, `docs/SETUP.md` |
| Auth / MFA / RBAC | partial | MFA enroll + AAL2 gate; cookie migration debt |
| Input/XSS/SSRF/headers | partial | sanitize, safeFetch, security headers |
| Secrets / deps | partial | `.env.example`, rotation doc; gitleaks/CI follow-up |
| Reliability / Redis | partial | Upstash module + precheck; set `REQUIRE_UPSTASH=true` in prod |
| Data / GDPR / backups | partial | docs; soft-delete/PITR ops remaining |
| Observability | partial | docs; Sentry/pino later |
| Process / CI / Docker | partial | Dockerfile + checklist; full CI matrix later |
| A11y / perf budgets | partial | existing site; Lighthouse CI later |
| Pen-test / disclosure | partial | `public/.well-known/security.txt`, checklist |

## Manual dashboard steps (you)

1. Set `ADMIN_BASE_PATH`, `BOOTSTRAP_ADMIN_EMAIL`, `ALLOW_FIRST_USER_BOOTSTRAP=false` in Vercel + `.env.local`.
2. Apply migrations `009`, `010`; run `node scripts/sync-bootstrap-settings.mjs`.
3. Confirm bootstrap email → secret login → MFA → disable public signups.
4. Enable refresh token rotation; set JWT expiry; enable leaked password protection if plan supports it.
5. Create Upstash Redis; set Redis env + `REQUIRE_UPSTASH=true`.
6. Enable backups / spend limits / Firewall rules / uptime monitor on `/api/health`.

## Remaining risks

- Browser token storage until cookie migration.
- Incomplete automated ASVS evidence for every control.
- Production without Redis until `REQUIRE_UPSTASH=true`.
