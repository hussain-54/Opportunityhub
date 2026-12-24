import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle, BRAND_NAME } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { submitContactMessage } from "@/lib/public-actions";
import { assertFormCooldown, FORM_KEYS, isHoneypotFilled, markFormSubmitted } from "@/lib/form-guard";

export const Route = createFileRoute("/advertise")({
  head: () => ({
    meta: [
      { title: pageTitle("Advertise with us") },
      {
        name: "description",
        content: `Advertise or sponsor opportunities on ${BRAND_NAME}.`,
      },
      { property: "og:url", content: absoluteUrl("/advertise") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/advertise") }],
  }),
  component: AdvertisePage,
});

function AdvertisePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (isHoneypotFilled(form.get("company"))) return;
    const cooldown = assertFormCooldown(FORM_KEYS.contact);
    if (cooldown) {
      toast.error(cooldown);
      return;
    }
    setBusy(true);
    const result = await submitContactMessage({
      data: {
        name,
        email,
        subject: "Advertising inquiry",
        message,
      },
    });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    markFormSubmitted(FORM_KEYS.contact);
    toast.success("Thanks. The partnerships team will review your inquiry.");
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-3xl py-16">
        <p className="eyebrow text-bridge">Partnerships</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy">Advertise with FutureBridge</h1>
        <p className="mt-4 text-lg text-ink-muted">
          Reach students and professionals looking for verified scholarships, fellowships, jobs, and study programs.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="border border-rule bg-surface p-5">
            <h2 className="font-semibold text-navy">Display placements</h2>
            <p className="mt-2 text-sm text-ink-muted">Homepage, listing, article, sidebar, and footer sponsorships labeled as sponsored.</p>
          </div>
          <div className="border border-rule bg-surface p-5">
            <h2 className="font-semibold text-navy">Sponsored opportunities</h2>
            <p className="mt-2 text-sm text-ink-muted">Clearly labeled sponsored listings with campaign dates and destination URLs.</p>
          </div>
        </div>
        <p className="mt-8 border border-rule bg-paper p-4 text-sm text-ink-muted">
          Media kit figures will be published after verified audience analytics are available. We do not display estimated
          or placeholder traffic numbers.
        </p>
        <form onSubmit={onSubmit} className="mt-10 space-y-4 border border-rule bg-surface p-6">
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <label className="block text-sm">
            Name
            <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-rule px-3 py-2" />
          </label>
          <label className="block text-sm">
            Email
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full border border-rule px-3 py-2" />
          </label>
          <label className="block text-sm">
            Campaign details
            <textarea required value={message} onChange={(e) => setMessage(e.target.value)} rows={5} className="mt-1 w-full border border-rule px-3 py-2" />
          </label>
          <button disabled={busy} className="bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-bridge">
            {busy ? "Sending…" : "Send inquiry"}
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
