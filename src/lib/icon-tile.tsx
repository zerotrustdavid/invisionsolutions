import { ImageResponse } from "next/og";
import { BRAND_COLOURS, fitLetter } from "@/lib/brand";
import { LETTER_I } from "@/lib/wordmark";

/**
 * The icon tile: the serif i with its blue dot, paper on a full-bleed, opaque
 * ink square. Every icon the site serves is drawn by this one function, from
 * the outlined letter in `wordmark.ts`, so they cannot drift apart.
 *
 * `fill` is how much of the square the letter fills. At 0.6 or less the letter
 * and dot sit inside the central circle of 80% diameter that Android keeps when
 * it masks an icon, so the same image is safe as a maskable icon.
 */
export function iconTile(px: number, fill: number) {
  const box = 100;
  const { s, tx, ty } = fitLetter(box, fill);
  return new ImageResponse(
    (
      <svg width={px} height={px} viewBox={`0 0 ${box} ${box}`} fill="none">
        <rect width={box} height={box} fill={BRAND_COLOURS.ink} />
        <g transform={`translate(${tx} ${ty}) scale(${s})`}>
          <path d={LETTER_I.path} fill={BRAND_COLOURS.paper} />
          <circle cx={LETTER_I.dot.cx} cy={LETTER_I.dot.cy} r={LETTER_I.dot.r} fill={BRAND_COLOURS.blue} />
        </g>
      </svg>
    ),
    { width: px, height: px },
  );
}
