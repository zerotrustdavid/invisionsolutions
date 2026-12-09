import { iconTile } from "@/lib/icon-tile";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/**
 * Home-screen icon for iOS. iOS rounds the corners itself, so the tile is a
 * plain square, the same as the favicon.
 */
export default function AppleIcon() {
  return iconTile(180, 0.6);
}
