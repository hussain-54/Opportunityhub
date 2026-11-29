import { createContext, useContext, type ReactNode } from "react";

const AdminBaseContext = createContext<string | null>(null);

export function AdminBaseProvider({
  base,
  children,
}: {
  base: string;
  children: ReactNode;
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
