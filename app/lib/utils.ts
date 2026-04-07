import type { BoundaryPoint } from "../types";

export function isPointInPolygon(
  px: number,
  py: number,
  polygon: BoundaryPoint[] | null,
): boolean {
  if (!polygon || polygon.length < 3) return true;

  let isInside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x,
      yi = polygon[i].y;
    const xj = polygon[j].x,
      yj = polygon[j].y;

    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) isInside = !isInside;
  }
  return isInside;
}

export type ExportType =
  | "all"
  | "ocr"
  | "equipment"
  | "poles"
  | "pdf"
  | "polemaster";

export function generateSessionId(dxfPath: string): string {
  const fileName = dxfPath.split(/[/\\]/).pop() ?? "session";
  const base = fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 40);
  return `${base}-${Date.now()}`;
}

export const SESSION_KEY = (id: string) => `tvantage_session_${id}`;
