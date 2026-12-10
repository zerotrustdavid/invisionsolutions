"use client";

import { useSyncExternalStore } from "react";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Vercel Web Analytics, as /privacy and /cookies describe it:
 * - not loaded at all when the browser sends Global Privacy Control or Do Not
 *   Track, so the script never runs for a visitor who has opted out;
 * - the page address is sent without its query string or fragment.
 * Rendered only when ANALYTICS_ON (src/lib/analytics.ts).
 */
function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1";
}

const noSubscribe = () => () => {};

function strip(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = "";
  url.hash = "";
  return { ...event, url: url.toString() };
}

export function SiteAnalytics() {
  // Server render and first client render: off. Then on unless opted out.
  const allowed = useSyncExternalStore(noSubscribe, () => !optedOut(), () => false);
  return allowed ? <Analytics beforeSend={strip} /> : null;
}
