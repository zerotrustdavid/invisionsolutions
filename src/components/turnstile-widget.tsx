"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { TURNSTILE_SCRIPT, TURNSTILE_SITE_KEY } from "@/lib/turnstile";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** The script is loaded once per page, however many forms ask for it. */
let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no api")));
    script.onerror = () => {
      loading = null;
      reject(new Error("blocked"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export type TurnstileHandle = { reset: () => void };

/**
 * Cloudflare's check, rendered only when the site was built with a site key
 * (the form decides). Reports the token, or its loss, to the form. A token is
 * single use and lasts five minutes, so the form resets the widget after every
 * submission and Cloudflare's own expiry callback clears it.
 *
 * Light theme always: the site is light only.
 */
export const TurnstileWidget = forwardRef<TurnstileHandle, { onToken: (token: string | null) => void; onUnavailable: () => void }>(
  function TurnstileWidget({ onToken, onUnavailable }, ref) {
    const box = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);
    const [failed, setFailed] = useState(false);
    const callbacks = useRef({ onToken, onUnavailable });
    callbacks.current = { onToken, onUnavailable };

    useImperativeHandle(ref, () => ({
      reset() {
        callbacks.current.onToken(null);
        if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
      },
    }));

    useEffect(() => {
      let cancelled = false;
      loadTurnstile()
        .then((api) => {
          if (cancelled || !box.current) return;
          widget.current = api.render(box.current, {
            sitekey: TURNSTILE_SITE_KEY,
            theme: "light",
            // Flexible needs at least 300px; below that (small phones) use compact.
            size: box.current.clientWidth < 300 ? "compact" : "flexible",
            callback: (token: string) => callbacks.current.onToken(token),
            "expired-callback": () => callbacks.current.onToken(null),
            "error-callback": () => {
              callbacks.current.onToken(null);
              // Returning nothing lets Cloudflare retry on its own.
            },
          });
        })
        .catch(() => {
          if (cancelled) return;
          setFailed(true); // collapse the empty box; the form explains on submit
          callbacks.current.onUnavailable();
        });
      return () => {
        cancelled = true;
        if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
        widget.current = null;
      };
    }, []);

    return <div ref={box} data-turnstile className={failed ? "hidden" : "mt-7 min-h-[65px] max-w-[400px]"} />;
  },
);
