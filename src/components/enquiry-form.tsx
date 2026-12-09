"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { PUBLIC_CONTACT_ADDRESS } from "@/lib/mailboxes";
import type { FormKind } from "@/lib/enquiry";
import { TURNSTILE_ON } from "@/lib/turnstile";
import { TurnstileWidget, type TurnstileHandle } from "./turnstile-widget";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "textarea" | "select";
  required?: boolean;
  options?: string[];
  rows?: number;
  placeholder?: string;
  full?: boolean;
};

type Status = "idle" | "submitting" | "success" | "error";

/**
 * Why a submission failed, so a screenshot of the failure is enough to tell the
 * causes apart without opening a browser console. They need different actions:
 *
 *   invalid       - the server did not accept a field. Visitor can fix it.
 *   rate_limited  - too many submissions from one connection. Wait.
 *   unavailable   - the server accepted it but could not send it, or is not
 *                   configured. Nothing was sent. Mine to fix.
 *   unreachable   - the request never arrived: offline, or something blocking it.
 *
 * Three more exist only when the site is built with Turnstile on:
 *
 *   challenge          - Cloudflare did not confirm the check. Try again.
 *   challenge_pending  - the check has not finished yet. Nothing was sent.
 *   challenge_blocked  - the check could not load at all (often a blocker).
 */
type Failure =
  | "invalid"
  | "rate_limited"
  | "unavailable"
  | "unreachable"
  | "challenge"
  | "challenge_pending"
  | "challenge_blocked";

const REASONS: Record<Failure, string> = {
  invalid: "Some of the details were not accepted. Please check them and try again.",
  rate_limited: "There have been several messages from this connection in a short time. Please wait a few minutes and try again.",
  unavailable: "The message could not be delivered, so nothing was sent.",
  unreachable: "The request did not reach the site, so nothing was sent. Please check your connection and try again.",
  challenge: "The check that you are not a bot did not pass, so nothing was sent. Please try again.",
  challenge_pending: "The check that you are not a bot has not finished, so nothing was sent. Please wait a moment and try again.",
  challenge_blocked:
    "The check that you are not a bot could not load, so nothing was sent. Something in your browser may be blocking challenges.cloudflare.com.",
};

/**
 * What the browser may fill in for each field (WCAG 2.2 success criterion 1.3.5,
 * Identify Input Purpose). Fields with no standard purpose are left alone.
 */
const AUTOCOMPLETE: Record<string, string> = {
  name: "name",
  email: "email",
  company: "organization",
  role: "organization-title",
};

/**
 * Said beside the submit button, where the details are collected, so nobody
 * sends anything without being told what happens to it. Replying to an enquiry
 * does not rest on consent, so this is information, not a tick box: a box that
 * had to be ticked would suggest a choice the visitor does not really have.
 * Publication of a testimonial does rest on consent, and that choice is the
 * form's own "May I publish this?" field.
 */
const PRIVACY_NOTE: Record<FormKind, string> = {
  contact: "I use these details to reply to you, never for marketing.",
  enquiry: "I use these details to reply to you, never for marketing.",
  testimonial:
    "I use these details to reply to you and, only in the way you choose above, to publish your words. Never for marketing.",
};

const inputClass =
  "mt-2 w-full rounded-[3px] border border-control bg-paper px-3.5 py-3 font-sans text-[0.9375rem] text-ink placeholder:text-faint outline-none transition-colors focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent";

/**
 * A form that posts to this site's own /api/enquiry route, which emails the
 * submission. It reports success only when the server says the message was
 * accepted for delivery.
 */
function EnquiryForm({
  kind,
  fields,
  submitLabel = "Send message",
  successTitle = "Message sent",
  successBody,
  compact = false,
}: {
  kind: FormKind;
  fields: Field[];
  submitLabel?: string;
  successTitle?: string;
  successBody: ReactNode;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [failure, setFailure] = useState<Failure | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const [token, setToken] = useState<string | null>(null);
  const [challengeBlocked, setChallengeBlocked] = useState(false);

  // The form, and the button that had focus, are replaced by the confirmation.
  // Move focus to it, so keyboard and screen reader users land on the outcome
  // rather than at the top of the page.
  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (TURNSTILE_ON && !token) {
      setFailure(challengeBlocked ? "challenge_blocked" : "challenge_pending");
      setStatus("error");
      return;
    }
    setStatus("submitting");
    setFailure(null);

    const form = event.currentTarget;
    const data = new FormData(form);
    const values: Record<string, string> = {};
    for (const field of fields) {
      const value = data.get(field.name);
      if (typeof value === "string") values[field.name] = value;
    }

    let outcome: Failure | "sent";
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The honeypot checkbox is omitted by browsers when unchecked, so it is
        // only present here if something ticked it.
        body: JSON.stringify({
          kind,
          fields: values,
          botcheck: data.get("botcheck") ? "1" : "",
          ...(TURNSTILE_ON ? { turnstile: token } : {}),
        }),
      });
      const result: { ok?: boolean; error?: unknown } = await response.json().catch(() => ({}));
      outcome =
        response.ok && result.ok === true
          ? "sent"
          : response.status === 403 && result.error === "challenge"
            ? "challenge"
            : response.status === 400
            ? "invalid"
            : response.status === 429
              ? "rate_limited"
              : "unavailable";
    } catch {
      // fetch only rejects when the request never completed.
      outcome = "unreachable";
    }

    // A Turnstile token is good for one submission only, whatever happened to it.
    turnstile.current?.reset();

    if (outcome === "sent") {
      setStatus("success");
      form.reset();
    } else {
      setFailure(outcome);
      setStatus("error");
    }
  }

  const reason = failure ? REASONS[failure] : null;

  if (status === "success") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="border-t border-line-strong pt-8 outline-none"
      >
        <p className="t-label">{successTitle}</p>
        <p className="mt-3 font-serif text-[1.375rem] leading-snug text-ink">
          {successBody}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`border-t border-line-strong ${compact ? "pt-6" : "pt-8"}`}
    >
      {/* Honeypot: unchecked checkboxes are omitted from FormData by browsers. */}
      <input
        type="checkbox"
        name="botcheck"
        className="hidden"
        style={{ display: "none" }}
        tabIndex={-1}
        autoComplete="off"
      />

      <div className={`grid gap-5 ${compact ? "" : "sm:grid-cols-2"}`}>
        {fields.map((field) => {
          const id = `${kind}-${field.name}`;
          const wrapper = field.full || compact ? "sm:col-span-2" : "";
          return (
            <div key={field.name} className={wrapper}>
              <label htmlFor={id} className="block font-sans text-[0.875rem] font-medium text-ink">
                {field.label}
                {!field.required && (
                  <span className="ml-1.5 font-normal text-faint">(optional)</span>
                )}
              </label>

              {field.type === "textarea" ? (
                <textarea
                  id={id}
                  name={field.name}
                  required={field.required}
                  rows={field.rows ?? 5}
                  placeholder={field.placeholder}
                  className={inputClass}
                />
              ) : field.type === "select" ? (
                <select
                  id={id}
                  name={field.name}
                  required={field.required}
                  defaultValue=""
                  className={inputClass}
                >
                  <option value="" disabled>
                    Select one
                  </option>
                  {field.options?.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  name={field.name}
                  type={field.type ?? "text"}
                  autoComplete={AUTOCOMPLETE[field.name]}
                  required={field.required}
                  placeholder={field.placeholder}
                  className={inputClass}
                />
              )}
            </div>
          );
        })}
      </div>

      {status === "error" && (
        <div className="mt-4" role="alert" aria-live="polite">
          <p className="font-sans text-[0.9375rem] text-danger">
            Something went wrong sending that. Please try again, or email{" "}
            <a
              href={`mailto:${PUBLIC_CONTACT_ADDRESS}`}
              className="underline underline-offset-4"
            >
              {PUBLIC_CONTACT_ADDRESS}
            </a>{" "}
            directly.
          </p>
          {/* The specific cause, so a screenshot of the failure is enough to
              diagnose it without asking anyone to open a browser console. */}
          {reason && <p className="mt-1.5 font-sans text-[0.8125rem] text-slate">{reason}</p>}
        </div>
      )}

      {TURNSTILE_ON && (
        <TurnstileWidget ref={turnstile} onToken={setToken} onUnavailable={() => setChallengeBlocked(true)} />
      )}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="mt-7 inline-flex items-center gap-2 rounded-[3px] border border-ink bg-ink px-[19px] py-[11px] font-sans text-[0.9375rem] font-medium leading-none text-paper transition-colors hover:border-accent hover:bg-accent disabled:opacity-60"
      >
        {status === "submitting" ? "Sending…" : submitLabel}
      </button>
      <p className="mt-4 max-w-[34rem] font-sans text-[0.8125rem] leading-relaxed text-slate">
        {PRIVACY_NOTE[kind]} The{" "}
        <Link href="/privacy" className="link">
          privacy notice
        </Link>{" "}
        explains what I keep and for how long.
      </p>
    </form>
  );
}

export { EnquiryForm };
