import { createServerFn } from "@tanstack/react-start";
import { requireOpportunityStaff, requirePermission } from "@/lib/authorize";
import {
  deleteAdminOpportunity,
  getAdminOpportunityById,
  listAdminOpportunities,
  loadAdminOpportunityLookups,
  loadAdminOpportunityRelations,
  markAdminOpportunityVerified,
  saveAdminOpportunity,
  setAdminOpportunityPublication,
  type OpportunityListQuery,
} from "@/lib/admin-opportunities";
import { resolveStoredMediaUrl } from "@/lib/media-url";
import type { OpportunitySaveIntent } from "@/lib/opportunity-admin";
import { isR2Configured } from "@/lib/r2";
import { isAdminRole } from "@/lib/roles";

export const loadOpportunitiesPage = createServerFn({ method: "GET" })
  .validator((data: OpportunityListQuery | undefined) => data ?? {})
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const [lookups, list] = await Promise.all([
      loadAdminOpportunityLookups(),
      listAdminOpportunities(data),
    ]);
    return { ...lookups, ...list };
  });

export const loadOpportunityRelations = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    return loadAdminOpportunityRelations(data.id);
  });

export const saveOpportunity = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      intent: OpportunitySaveIntent;
      payload: unknown;
      levelIds: unknown;
      fieldIds: unknown;
      faqs: unknown;
    }) => data,
  )
  .handler(async ({ data }) => {
    const session = await requireOpportunityStaff();
    if (data.intent === "publish") await requirePermission("content.publish");
    return saveAdminOpportunity({
      actorId: session.userId,
      allowSponsored: isAdminRole(session.role),
      id: data.id,
      intent: data.intent,
      payload: data.payload,
      levelIds: data.levelIds,
      fieldIds: data.fieldIds,
      faqs: data.faqs,
    });
  });

export const setOpportunityPublication = createServerFn({ method: "POST" })
  .validator((data: { id: string; intent: "publish" | "unpublish" }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("content.publish");
    return setAdminOpportunityPublication({
      actorId: session.userId,
      id: data.id,
      intent: data.intent,
    });
  });

export const deleteOpportunity = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requireOpportunityStaff();
    return deleteAdminOpportunity(session.userId, data.id);
  });

export const markOpportunityVerified = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id: string;
      slug: string;
      official_url: string | null;
      deadline: string | null;
      deadline_is_rolling: boolean;
    }) => data,
  )
  .handler(async ({ data }) => {
    const session = await requireOpportunityStaff();
    return markAdminOpportunityVerified({ actorId: session.userId, ...data });
  });

export const loadOpportunityPreview = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const row = await getAdminOpportunityById(data.id);
    if (!row) return null;
    const imageUrl = await resolveStoredMediaUrl(row.image);
    return { ...row, imageUrl, r2Configured: isR2Configured() };
  });
