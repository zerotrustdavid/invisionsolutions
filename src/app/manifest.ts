import type { MetadataRoute } from "next";
import { BRAND_COLOURS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/metadata";

/**
 * Web manifest, so Android shows the brand icon and name when someone adds the
 * site to their home screen (issue #58).
 *
 * `display: "browser"`: the shortcut opens the site in the browser as usual. It
 * is a website, not an app, and nothing here makes it installable as one.
 * Both colours are the light paper, the one theme the site has, matching
 * `themeColor` in layout.tsx. Each icon is listed twice, as `any` and as
 * `maskable`: the tile is full-bleed ink with the letter inside Android's safe
 * zone, so it survives being masked to a circle or squircle.
 */
export default function manifest(): MetadataRoute.Manifest {
  const icons = [192, 512].flatMap((px) =>
    (["any", "maskable"] as const).map((purpose) => ({
      src: `/icon-${px}.png`,
      sizes: `${px}x${px}`,
      type: "image/png",
      purpose,
    })),
  );
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    start_url: "/",
    scope: "/",
    display: "browser",
    background_color: BRAND_COLOURS.paper,
    theme_color: BRAND_COLOURS.paper,
    icons,
  };
}
