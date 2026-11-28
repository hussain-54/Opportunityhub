import { useEffect, useId, useRef } from "react";
import { getTurnstileSiteKey, isTurnstileEnabled } from "@/lib/turnstile";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const SCRIPT_ID = "cf-turnstile-script";

type Props = {
  onToken: (token: string | null) => void;
  className?: string;
};

export function TurnstileField({ onToken, className = "" }: Props) {
  const enabled = isTurnstileEnabled();
  const siteKey = getTurnstileSiteKey();
  const hostId = useId().replace(/:/g, "");
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      onToken(null);
      return;
    }

    function mount() {
      const el = document.getElementById(hostId);
      if (!el || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(el, {
        sitekey: siteKey,
        theme: "auto",
        callback: (token) => onToken(token),
        "expired-callback": () => onToken(null),
      });
    }

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = () => mount();
      document.head.appendChild(script);
    } else if (window.turnstile) {
      mount();
    } else {
      script.addEventListener("load", mount);
    }

    return () => {
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          // ignore
        }
        widgetId.current = null;
      }
    };
  }, [enabled, hostId, onToken, siteKey]);

  if (!enabled) return null;

  return <div id={hostId} className={className} />;
}
