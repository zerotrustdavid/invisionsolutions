import { iconTile } from "@/lib/icon-tile";

// Android home-screen icon, listed in the web manifest (src/app/manifest.ts).
export const dynamic = "force-static";

export function GET() {
  return iconTile(512, 0.6);
}
