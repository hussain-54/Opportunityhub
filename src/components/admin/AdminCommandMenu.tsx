import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

type AdminCommandMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const NAV = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/opportunities", label: "Opportunities" },
  { to: "/admin/submissions", label: "Submissions" },
  { to: "/admin/reports", label: "Reports" },
  { to: "/admin/media", label: "Media" },
  { to: "/admin/categories", label: "Categories" },
  { to: "/admin/regions", label: "Regions" },
  { to: "/admin/countries", label: "Countries" },
  { to: "/admin/degree-levels", label: "Degree levels" },
  { to: "/admin/fields-of-study", label: "Fields of study" },
  { to: "/admin/subscribers", label: "Subscribers" },
  { to: "/admin/newsletters", label: "Newsletters" },
  { to: "/admin/ads", label: "Ads" },
  { to: "/admin/partners", label: "Partners" },
  { to: "/admin/organizations", label: "Organizations" },
  { to: "/admin/pages", label: "Pages" },
  { to: "/admin/redirects", label: "Redirects" },
  { to: "/admin/seo", label: "SEO" },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/contact", label: "Contact" },
  { to: "/admin/settings", label: "Settings" },
  { to: "/admin/audit", label: "Audit log" },
  { to: "/admin/blog", label: "Journal" },
] as const;

export function AdminCommandMenu({ open, onOpenChange }: AdminCommandMenuProps) {
  const navigate = useNavigate();

  function go(to: (typeof NAV)[number]["to"]) {
    onOpenChange(false);
    void navigate({ to });
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Jump to admin page…" />
      <CommandList>
        <CommandEmpty>No matching page.</CommandEmpty>
        <CommandGroup heading="Quick actions">
          <CommandItem
            value="new opportunity"
            onSelect={() => {
              onOpenChange(false);
              void navigate({ to: "/admin/opportunities" });
              window.setTimeout(() => {
                window.dispatchEvent(new Event("admin:new-opportunity"));
              }, 50);
            }}
          >
            New opportunity
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {NAV.map((item) => (
            <CommandItem key={item.to} value={item.label} onSelect={() => go(item.to)}>
              {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
