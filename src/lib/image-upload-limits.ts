export const ADMIN_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

export const ADMIN_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
] as const;

export function validateAdminImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): string | null {
  if (!ADMIN_IMAGE_TYPES.includes(file.type as (typeof ADMIN_IMAGE_TYPES)[number])) {
    return "Unsupported file type. Use JPEG, PNG, WebP, GIF, or SVG.";
  }
  if (file.size > ADMIN_IMAGE_MAX_BYTES) {
    return "File too large (max 8MB).";
  }
  return null;
}
