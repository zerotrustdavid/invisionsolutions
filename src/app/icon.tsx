import { iconTile } from "@/lib/icon-tile";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/**
 * Favicon: the icon tile (src/lib/icon-tile.tsx). The square is full-bleed and
 * opaque, with no rounded corners and no transparency, so a platform that crops
 * it to a circle or fills transparency with white (LinkedIn does) never shows
 * white corners. It also keeps the icon legible on both a light and a dark tab
 * strip.
 */
export default function Icon() {
  return iconTile(32, 0.62);
}
