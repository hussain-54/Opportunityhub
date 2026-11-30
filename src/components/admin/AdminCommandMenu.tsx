import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { publicAdminHref } from "@/lib/admin-href";

type AdminCommandMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  adminBase: string;
};

const NAV = [
  { path: "", label: "Overview" },
  { path: "opportunities", label: "Opportunities" },
  { path: "categories", label: "Categories" },
  { path: "regions", label: "Regions" },
  { path: "blog", label: "Articles" },
  { path: "media", label: "Media Library" },
  { path: "newsletters", label: "Newsletter" },
  { path: "users", label: "Users & Roles" },
  { path: "settings", label: "Settings" },
  { path: "audit", label: "Audit Logs" },
  { path: "analytics", label: "Analytics" },
  { path: "submissions", label: "Submissions" },
  { path: "reports", label: "Reports" },
  { path: "countries", label: "Countries" },
  { path: "degree-levels", label: "Degree levels" },
  { path: "fields-of-study", label: "Fields of study" },
  { path: "subscribers", label: "Subscribers" },
  { path: "organizations", label: "Organizations" },
  { path: "pages", label: "Pages" },
  { path: "redirects", label: "Redirects" },
  { path: "seo", label: "SEO" },
  { path: "contact", label: "Contact Inbox" },
  { path: "ads", label: "Ads (internal)" },
  { path: "partners", label: "Partners (internal)" },
] as const;

export function AdminCommandMenu({ open, onOpenChange, adminBase }: AdminCommandMenuProps) {
  function go(path: string) {
    onOpenChange(false);
    window.location.assign(publicAdminHref(adminBase, path));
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
              window.location.assign(publicAdminHref(adminBase, "opportunities") + "?new=1");
            }}
          >
            New opportunity
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {NAV.map((item) => (
            <CommandItem key={item.path || "home"} value={item.label} onSelect={() => go(item.path)}>
              {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
