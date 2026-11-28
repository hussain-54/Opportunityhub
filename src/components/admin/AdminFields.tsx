export function AdminLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
      {children}
    </label>
  );
}

export function AdminText({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <AdminLabel>{label}</AdminLabel>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
      />
    </div>
  );
}

export function AdminArea({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <div>
      <AdminLabel>{label}</AdminLabel>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
      />
    </div>
  );
}

export function AdminSelect({
  label,
  value,
  onChange,
  children,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div>
      <AdminLabel>{label}</AdminLabel>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-xl border border-rule bg-white px-3 py-2 text-sm outline-none focus:border-navy"
      >
        {children}
      </select>
    </div>
  );
}

export function AdminToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-navy"
      />
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-navy">{label}</span>
    </label>
  );
}

export function AdminModal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40" onClick={onClose}>
      <div className="min-h-full p-4 md:p-10">
        <div
          className={`mx-auto border border-rule bg-white ${wide ? "max-w-4xl" : "max-w-3xl"}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-rule bg-white p-5">
            <h3 className="font-display text-2xl font-bold text-navy">{title}</h3>
            <button type="button" onClick={onClose} className="px-2 py-1 text-ink-muted hover:text-bridge">
              Close
            </button>
          </div>
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
