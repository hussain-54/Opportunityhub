import { useEffect } from "react";

export const ADMIN_SAVE_EVENT = "admin:save";

/** Listen for Ctrl/Cmd+S dispatched from the admin shell. */
export function useAdminSaveHotkey(onSave: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      onSave();
    };
    window.addEventListener(ADMIN_SAVE_EVENT, handler);
    return () => window.removeEventListener(ADMIN_SAVE_EVENT, handler);
  }, [onSave, enabled]);
}

export function dispatchAdminSave() {
  window.dispatchEvent(new Event(ADMIN_SAVE_EVENT));
}
