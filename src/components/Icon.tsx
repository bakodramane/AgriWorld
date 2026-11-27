// Original line icons drawn for AgriWorld (24×24, stroke-based). No third-party icon assets are used.
import type { CSSProperties } from 'react';

const P: Record<string, string[]> = {
  globe: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
  wheat: ['M12 21V8', 'M12 8c-2-1-3-3-3-5 2 0 3 2 3 5z', 'M12 8c2-1 3-3 3-5-2 0-3 2-3 5z', 'M12 13c-2-1-4-2-4-5 2 0 4 2 4 5z', 'M12 13c2-1 4-2 4-5-2 0-4 2-4 5z', 'M12 18c-2-1-4-2-4-5 2 0 4 2 4 5z', 'M12 18c2-1 4-2 4-5-2 0-4 2-4 5z'],
  grain: ['M12 21V9', 'M12 9c-3 0-4-3-4-6 3 0 4 3 4 6z', 'M12 9c3 0 4-3 4-6-3 0-4 3-4 6z', 'M12 15c-3 0-5-2-5-5 3 0 5 2 5 5z', 'M12 15c3 0 5-2 5-5-3 0-5 2-5 5z'],
  rice: ['M5 20c3-6 5-10 6-17', 'M11 3c1 4 3 7 7 9', 'M8 12c-1-2-3-3-4-3', 'M9 9c-1-2 0-4 1-5', 'M14 9c1-1 3-1 4 0', 'M16 13c1 0 3 1 3 3', 'M3 21h18'],
  maize: ['M12 3c3 2 4 6 4 10s-2 7-4 8c-2-1-4-4-4-8s1-8 4-10z', 'M10 7h4', 'M9 11h6', 'M9 15h6', 'M8 21c-2-3-4-5-5-9 3 1 5 4 6 7', 'M16 21c2-3 4-5 5-9-3 1-5 4-6 7'],
  root: ['M7 5c-2 3-2 8 1 12 2 3 5 4 8 4-1-4-2-9-5-12-1-2-3-3-4-4z', 'M7 5c-1-1-1-2 0-2', 'M9 4l1-2', 'M5 6L3 5', 'M10 10l2 1', 'M11 14l2 1'],
  bean: ['M8 4c4 0 6 3 6 6 0 2 2 2 4 2 2 2 1 8-6 8-5 0-8-4-8-9 0-4 1-7 4-7z', 'M8 9c1 2 3 3 5 3'],
  cane: ['M8 21V3', 'M8 8h3', 'M8 14h3', 'M14 21V5', 'M14 10h3', 'M14 16h3', 'M8 5c-2 0-4-1-5-3', 'M14 7c2-1 4-1 6-3'],
  cotton: ['M12 21v-8', 'M12 13a3 3 0 1 1 0-6a3 3 0 1 1 0 6', 'M9 10a3 3 0 1 1-1-5', 'M15 10a3 3 0 1 0 1-5', 'M12 7a3 3 0 1 1 0-4', 'M8 17c2 0 3-2 4-4', 'M16 17c-2 0-3-2-4-4'],
  coffee: ['M12 3c4 2 6 6 6 9s-2 8-6 9c-4-1-6-5-6-9s2-7 6-9z', 'M12 3c-2 4-2 7 0 9s2 6 0 9'],
  cocoa: ['M12 2c4 2 6 6 6 10s-2 8-6 10c-4-2-6-6-6-10s2-8 6-10z', 'M12 2v20', 'M8 6c1 4 1 8 0 12', 'M16 6c-1 4-1 8 0 12'],
  palm: ['M12 21V10', 'M12 10C9 6 6 6 3 8', 'M12 10c3-4 6-4 9-2', 'M12 10c-1-4-3-6-6-7', 'M12 10c1-4 3-6 6-7', 'M10 14a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
  banana: ['M5 6c0 7 4 13 12 13 2 0 3-1 3-2-7 0-11-5-11-11', 'M5 6l1-3h2l1 3'],
  tomato: ['M12 7c5 0 8 3 8 7s-4 7-8 7-8-3-8-7 3-7 8-7z', 'M12 7V4', 'M9 6l3 1 3-1', 'M8 8l4 1 4-1'],
  cattle: ['M4 10l-1-4 3 2', 'M20 10l1-4-3 2', 'M6 8c1-1 3-2 6-2s5 1 6 2l1 4c0 3-1 5-3 6l-1 3h-6l-1-3c-2-1-3-3-3-6z', 'M9 13h.01', 'M15 13h.01', 'M10 17c1 1 3 1 4 0'],
  sheep: ['M6 9a3 3 0 0 1 4-3 3 3 0 0 1 5 0 3 3 0 0 1 4 3 3 3 0 0 1 0 5 3 3 0 0 1-4 3 3 3 0 0 1-5 0 3 3 0 0 1-4-3 3 3 0 0 1 0-5z', 'M8 17v4', 'M16 17v4', 'M3 10a2 2 0 1 0 4 0'],
  goat: ['M7 4l2 4', 'M17 4l-2 4', 'M8 8c1-1 2-1 4-1s3 0 4 1l1 5c0 3-2 6-5 8-3-2-5-5-5-8z', 'M12 17v4', 'M10 12h.01', 'M14 12h.01'],
  pig: ['M5 12c0-4 3-6 7-6s8 2 8 6-3 6-7 6c-1 0-2 0-3-.5L8 20l-.5-3C6 16 5 14 5 12z', 'M5 10l-2-1', 'M15 11h.01', 'M19 12h2'],
  chicken: ['M9 4a3 3 0 0 1 4 3v3c4 0 7 3 7 6 0 3-3 5-7 5s-7-2-7-5c0-2 1-3 2-4V7', 'M6 7H4l2-1', 'M11 21v1', 'M14 21v1', 'M9 2l1 2'],
  camel: ['M3 9l2-2 2 1v4', 'M7 12c2-4 3-5 4-5s2 3 3 3 2-3 3-3 2 2 3 6v6', 'M8 12v8', 'M11 13v7', 'M16 15v5', 'M20 18v2'],
  meat: ['M15 4c3 0 5 3 5 6 0 4-4 8-9 8H8l-3 3-1-1 3-3v-3c0-5 4-10 8-10z', 'M13 8a2 2 0 1 0 0.01 0'],
  milk: ['M9 3h6', 'M9 3v3l-2 3v12h10V9l-2-3V3', 'M7 13h10'],
  egg: ['M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0c0-4 3-10 7-10z'],
  market: ['M4 9l2-5h12l2 5', 'M4 9c0 2 2 3 4 3s4-1 4-3c0 2 2 3 4 3s4-1 4-3', 'M5 12v8h14v-8', 'M10 20v-5h4v5'],
  forest: ['M8 3l4 7H9l4 6H3l4-6H4z', 'M8 16v5', 'M16 6l4 7h-3l3 4h-8l3-4h-3z', 'M16 17v4'],
  tractor: ['M7 17a3 3 0 1 0 0.01 0', 'M17 18a2 2 0 1 0 0.01 0', 'M4 15V9h6l2 4h6l2 2v3', 'M10 9V5h4l1 4', 'M18 13V8'],
  bowl: ['M3 11h18c0 5-4 9-9 9s-9-4-9-9z', 'M8 11c0-3 2-5 4-5s4 2 4 5', 'M12 6V3'],
  farm: ['M3 21V10l5-4 5 4v11', 'M6 21v-5h4v5', 'M13 21h8V12h-8', 'M15 12V9h4v3', 'M3 10l5-4 5 4'],
  leaf: ['M5 19c0-9 5-14 15-15-1 10-6 15-15 15z', 'M5 19l8-8'],
  water: ['M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z'],
  compare: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  ranking: ['M4 21v-7h4v7', 'M10 21V8h4v13', 'M16 21v-10h4v10', 'M12 3l1 2 2 .3-1.5 1.4.4 2.3-1.9-1-1.9 1 .4-2.3L9 5.3l2-.3z'],
  adviser: ['M12 3a4 4 0 1 0 0.01 0', 'M4 21c1-5 4-7 8-7s7 2 8 7', 'M17 4l3-1-1 3'],
  story: ['M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1z', 'M20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z'],
  almanac: ['M5 3h11l3 3v15H5z', 'M9 8h6', 'M9 12h6', 'M9 16h4'],
  share: ['M18 5a2 2 0 1 0 0.01 0', 'M6 12a2 2 0 1 0 0.01 0', 'M18 19a2 2 0 1 0 0.01 0', 'M8 11l8-5', 'M8 13l8 5'],
  settings: ['M12 9a3 3 0 1 0 0.01 0', 'M12 2v3', 'M12 19v3', 'M2 12h3', 'M19 12h3', 'M5 5l2 2', 'M17 17l2 2', 'M5 19l2-2', 'M17 7l2-2'],
  search: ['M10 4a6 6 0 1 0 0.01 0', 'M15 15l5 5'],
  play: ['M7 4l13 8-13 8z'],
  pause: ['M7 4v16', 'M17 4v16'],
  prev: ['M15 5l-7 7 7 7'],
  next: ['M9 5l7 7-7 7'],
  close: ['M5 5l14 14', 'M19 5L5 19'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  reset: ['M4 12a8 8 0 1 0 3-6', 'M4 4v4h4'],
  fullscreen: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M4 20h16'],
  link: ['M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1', 'M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'],
  layers: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
  info: ['M12 3a9 9 0 1 0 0.01 0', 'M12 11v6', 'M12 7h.01'],
  print: ['M7 9V3h10v6', 'M5 9h14v8H5z', 'M7 14h10v7H7z'],
};

export const ICON_NAMES = Object.keys(P);

export function iconPaths(name: string): string[] {
  return P[name] ?? P.grain;
}

export function Icon({ name, size = 18, title, style, className }: { name: string; size?: number; title?: string; style?: CSSProperties; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} style={style} className={className} focusable="false">
      {title && <title>{title}</title>}
      {iconPaths(name).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/** Rasterise an icon for use as a MapLibre image (no glyph server needed). */
export function iconImage(name: string, color: string, halo: string, px = 48): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.beginPath();
  ctx.arc(px / 2, px / 2, px / 2 - 2, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.save();
  ctx.translate(px * 0.2, px * 0.2);
  ctx.scale((px * 0.6) / 24, (px * 0.6) / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of iconPaths(name)) ctx.stroke(new Path2D(d));
  ctx.restore();
  return ctx.getImageData(0, 0, px, px);
}
