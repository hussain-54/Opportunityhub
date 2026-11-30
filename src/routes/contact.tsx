import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle, BRAND_NAME } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { supabase } from "@/integrations/supabase/client";
import { assertFormCooldown, FORM_KEYS, isHoneypotFilled, markFormSubmitted } from "@/lib/form-guard";
import { assertTurnstileClient } from "@/lib/turnstile";
import { TurnstileField } from "@/components/site/TurnstileField";
import { useSiteSettings } from "@/lib/site-settings";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: pageTitle("Contact") },
      {
        name: "description",
        content: `Contact the ${BRAND_NAME} editorial team about corrections, listing suggestions, or press.`,
      },
      { property: "og:url", content: absoluteUrl("/contact") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/contact") }],
  }),
  component: ContactPage,
});

function ContactPage() {
  const { settings } = useSiteSettings();
  const contactEmail = settings.contact_email || "hello@futurebridge.app";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (isHoneypotFilled(form.get("company"))) {
      toast.success("Message sent. We’ll get back to you soon.");
      return;
    }
    const cooldown = assertFormCooldown(FORM_KEYS.contact);
    if (cooldown) {
      toast.error(cooldown);
      return;
    }
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Name, email, and message are required.");
      return;
    }
    const captchaError = await assertTurnstileClient(turnstileToken);
    if (captchaError) {
      toast.error(captchaError);
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("contact_messages").insert({
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase().slice(0, 255),
      subject: subject.trim().slice(0, 200) || null,
      message: message.trim().slice(0, 5000),
      status: "open",
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not send message.");
      return;
    }
    markFormSubmitted(FORM_KEYS.contact);
    toast.success("Message sent. We’ll get back to you soon.");
    setName("");
    setEmail("");
    setSubject("");
    setMessage("");
  }

  return (
    <SiteLayout>
      <section className="container-prose py-20">
        <p className="eyebrow text-bridge">Support</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">Contact</h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          For corrections, listing suggestions, or media requests, use the form below or email{" "}
          <a className="font-medium text-bridge underline-offset-2 hover:underline" href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
          .
        </p>

        <form onSubmit={onSubmit} className="mt-10 max-w-xl space-y-4">
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
            className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
          />
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
          />
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we help?"
            required
            rows={6}
            className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
          />
          <TurnstileField onToken={setTurnstileToken} />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Sending…" : "Send message"}
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
