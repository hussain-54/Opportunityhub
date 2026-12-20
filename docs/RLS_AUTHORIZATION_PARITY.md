# RLS → Server Authorization Parity

**Date:** 2026-12-16  
**Source policies:** `supabase/migrations/` (canonical `001`–`010` + overlapping Lovable files)  
**Enforcement:** Neon has no RLS; authorization is via `requireAdminMfa` / `requirePermission` / session-scoped filters.

Status legend:

- **PASS** — server gate verified in code (handler calls authorize + correct scope)
- **PARTIAL** — mostly covered; residual risk noted
- **FAIL** — not equivalent
- **N/A** — storage/auth schema removed by design

| Table | Operation | Previous policy | New server authorization | Test | Status |
|-------|-----------|-----------------|--------------------------|------|--------|
| categories | SELECT | Public read | Public loaders / admin list requires `requireAdminMfa` | authorize + route gate | PASS |
| categories | INSERT/UPDATE/DELETE | `is_admin()` | `requireAdminMfa` on upsert/delete | authorize.test + route | PASS |
| regions | ALL write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| countries | ALL write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| degree_levels | ALL write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| fields_of_study | ALL write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| organizations | SELECT public active | Public filters | Public content loaders | content loaders | PASS |
| organizations | ALL write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| opportunities | SELECT | `published OR is_admin()` | Public: `published=true`; admin list: `requireAdminMfa` | content.ts + route | PASS |
| opportunities | INSERT/UPDATE/DELETE | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| opportunity_* junctions | Admin manage / public read | `is_admin()` writes | Via opportunity save under `requireAdminMfa` | route gate | PASS |
| blog_posts | SELECT published | `published OR is_admin()` | Public published filter; admin `requireAdminMfa` | content + route | PASS |
| blog_posts | write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| pages | public published / admin all | `is_admin()` writes | `requireAdminMfa` | route gate | PASS |
| media | SELECT public | Public read metadata | Admin library: `requireAdminMfa`; public `listMediaLibrary` now admin-only | authorize | PASS |
| media | write/delete | `is_admin()` | `requireAdminMfa` + R2 delete on media delete | route gate | PASS |
| bookmarks | ALL own | `auth.uid() = user_id` | Filters by `session.userId` only | public-actions | PASS |
| bookmarks | admin read | `is_admin()` | Not exposed as admin list (acceptable) | — | PARTIAL |
| reports | INSERT anyone | open insert | `submitListingReport` public insert | public-actions | PASS |
| reports | admin manage | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| ad_slots | public active read | active filter | `listActiveAds` | ops.ts | PASS |
| ad_slots | admin write | `is_admin()` | `requireAdminMfa` | route gate | PASS |
| partners | public active / admin write | same | `listActivePartners` + `requireAdminMfa` | PASS |
| site_settings | public read / admin write | same | public get + `requireAdminMfa` save | PASS |
| redirects | public read / admin write | same | robots/loaders + `requireAdminMfa` | PASS |
| audit_logs | admin read/insert | `is_admin()` | `requireAdminMfa` / server `writeAuditLog` with session actor | PARTIAL |
| newsletters | admin all | `is_admin()` | `requireAdminMfa` | PASS |
| newsletter_subscribers | anyone subscribe; admin manage | open insert + admin | public subscribe + `requireAdminMfa` admin | PASS |
| contact_messages | anyone insert; admin manage | open insert | public contact + `requireAdminMfa` | PASS |
| events | anyone insert; admin read | open insert | track/event inserts + admin analytics `requireAdminMfa` | PASS |
| opportunity_submissions | public insert; admin manage | open insert | public submit + `requireAdminMfa` | PASS |
| profiles | update own safe fields | `auth.uid()=id` + role immutable | Password/MFA via Better Auth; role change `requirePermission(users.assign_role)` | PASS |
| profiles | admin update | `is_admin()` | `requirePermission` for roles | PASS |
| mfa_recovery_codes | no direct client | deny | `/api/admin/mfa-recovery` + `requireAdminMfa`; user_id from session | PASS |
| storage.objects | admin upload bucket | storage policies | R2 via `/api/admin/upload-image` + `requireAdminMfa` | PASS |
| auth.users | Supabase Auth | Better Auth `user`/`session`/`account` | N/A |
| session_mfa_assurance | (new) | — | Server-only grant after TOTP; CASCADE on session delete | mfa-assurance + authorize tests | PASS |

## Notes

1. Unauthenticated users must not reach admin writes — previously FAIL on taxonomy routes; remediated with `requireAdminMfa` on every admin `createServerFn`.
2. MFA: former Supabase AAL2 JWT claim → `session_mfa_assurance` bound to Better Auth `session.id` (not `twoFactorEnabled`).
3. Policies marked PARTIAL need deeper product decisions (admin bookmark browser; client-callable `writeAuditLog` if any remain).
4. Do not mark PASS without a corresponding server call site; UI-only guards are insufficient.
