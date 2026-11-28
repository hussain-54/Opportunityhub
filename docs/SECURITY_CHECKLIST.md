# OWASP ASVS L2 / Top 10 checklist (living)

| Control | Status | Evidence |
|---------|--------|----------|
| Private admin path + probe 404 | pass | `e2e/admin-path.spec.ts`, `src/server.ts` |
| Bootstrap super_admin exact email + confirmed | pass | `009_bootstrap_admin.sql` |
| Role immutability / last super_admin | pass | `009_bootstrap_admin.sql` |
| MFA AAL2 gate | partial | `internal-admin.tsx`, `internal-admin.mfa.tsx` |
| Rate limit auth | partial | `api.auth.precheck.ts`, `src/lib/redis.ts` |
| SSRF safeFetch | pass | `src/lib/safe-fetch.ts` + tests |
| XSS sanitize | partial | `src/lib/sanitize-html.ts` |
| CSP / headers | partial | `src/lib/security-headers.ts` |
| RLS enabled | partial | migrations; CI RLS scan still TODO |
| Secrets not in client | partial | no `VITE_` for admin path; CI grep TODO |
| Passkeys/SSO | n/a | documented roadmap |
| K8s graceful shutdown | n/a | Vercel serverless — see ARCHITECTURE.md |

Update statuses as tests land. Never mark **pass** without evidence.
