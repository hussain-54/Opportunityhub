import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
};

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmDangerContext = createContext<ConfirmFn | null>(null);

export function ConfirmDangerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<ConfirmOptions>({ title: "Are you sure?" });
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    setOpts(next);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  function finish(value: boolean) {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setOpen(false);
  }

  return (
    <ConfirmDangerContext.Provider value={confirm}>
      {children}
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) finish(false);
        }}
      >
        <AlertDialogContent className="border-rule bg-white sm:rounded-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-navy">{opts.title}</AlertDialogTitle>
            {opts.description ? (
              <AlertDialogDescription className="text-ink-muted">
                {opts.description}
              </AlertDialogDescription>
            ) : (
              <AlertDialogDescription className="sr-only">
                Confirm this destructive action.
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="rounded-none font-mono text-[10px] font-bold uppercase tracking-widest"
              onClick={() => finish(false)}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none bg-danger font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-danger/90"
              onClick={() => finish(true)}
            >
              {opts.confirmLabel ?? "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmDangerContext.Provider>
  );
}

export function useConfirmDanger() {
  const fn = useContext(ConfirmDangerContext);
  if (!fn) {
    throw new Error("useConfirmDanger must be used within ConfirmDangerProvider");
  }
  return fn;
}
