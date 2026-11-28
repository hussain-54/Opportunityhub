import { createContext, useContext } from "react";

const AdminBaseContext = createContext<string | null>(null);

export function AdminBaseProvider({
  base,
  children,
}: {
  base: string;
  children: React.ReactNode;
}) {
  return <AdminBaseContext.Provider value={base}>{children}</AdminBaseContext.Provider>;
}

export function useAdminBase(): string {
  const base = useContext(AdminBaseContext);
  if (!base) {
    throw new Error("Admin base path is not available in this tree");
  }
  return base;
}

export function useAdminBaseOptional(): string | null {
  return useContext(AdminBaseContext);
}

/** Build public admin href from secret base (full page navigation). */
export function publicAdminHref(base: string, ...segments: string[]): string {
  const rest = segments
    .flatMap((s) => String(s).split("/"))
    .map((s) => s.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  return rest ? `/${base}/${rest}` : `/${base}`;
}
