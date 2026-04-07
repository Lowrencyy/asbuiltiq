"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import type { DigitResult, Segment } from "../types";
import type { BoundaryPoint } from "../types";
import { useSessionCache } from "../hooks/useSessionCache";
import { isPointInPolygon, SESSION_KEY } from "../lib/utils";
import type { ExportType } from "../lib/utils";
import Header from "../components/Header";
import ReviewLayout from "../components/ReviewLayout";
import DxfViewer from "../components/dxf/DxfViewer";
import EquipmentLayout from "../components/equipment/EquipmentLayout";
import PoleLayout from "../components/poles/PoleLayout";

interface CableSpanExport {
  span_id: number;
  layer: string;
  bbox: [number, number, number, number];
  cx: number;
  cy: number;
  segment_count: number;
  total_length: number;
  meter_value?: number | null;
  cable_runs: number;
  from_pole?: string | null;
  to_pole?: string | null;
}

type MapTab = "review" | "dxf" | "equipment" | "pole";

const TABS = [
  { key: "review", label: "OCR Review", icon: "🔍" },
  { key: "dxf", label: "DXF Viewer", icon: "🗺️" },
  { key: "equipment", label: "Equipment", icon: "⚙️" },
  { key: "pole", label: "Pole IDs", icon: "🔵" },
] as const;

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = Array.isArray(params.sessionId)
    ? params.sessionId[0]
    : (params.sessionId as string);

  const [dxfPath, setDxfPath] = useState<string>("");
  const [layers, setLayers] = useState<string[]>([]);
  const [results, setResults] = useState<DigitResult[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [mapTab, setMapTab] = useState<MapTab>("review");
  const [exporting, setExporting] = useState<ExportType | null>(null);
  const [globalBoundary, setGlobalBoundary] = useState<BoundaryPoint[] | null>(null);
  const [isMaskEnabled, setIsMaskEnabled] = useState<boolean>(true);
  const [cableSpans, setCableSpans] = useState<CableSpanExport[]>([]);
  const [layeredSegments, setLayeredSegments] = useState<Record<string, Segment[]>>({});
  const [visibleLayers, setVisibleLayers] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [segmentsFetching, setSegmentsFetching] = useState(true);

  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [projects, setProjects] = useState<{ id: number; name: string }[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const pendingExportRef = useRef<{ corrections: Record<number, string | null>; cableSpans: CableSpanExport[] } | null>(null);
  const pdfExportRef = useRef<(() => void) | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { getCache, setCache } = useSessionCache();

  // ── Load session from localStorage ──────────────────────────────────────
  useEffect(() => {
    if (!sessionId) return;
    try {
      const saved = localStorage.getItem(SESSION_KEY(sessionId));
      if (!saved) { router.replace("/"); return; }
      const parsed = JSON.parse(saved);
      if (!parsed.results?.length || !parsed.dxfPath) { router.replace("/"); return; }

      setDxfPath(parsed.dxfPath);
      if (parsed.layers) setLayers(parsed.layers);
      if (parsed.globalBoundary) setGlobalBoundary(parsed.globalBoundary);
      if (parsed.isMaskEnabled !== undefined) setIsMaskEnabled(parsed.isMaskEnabled);

      // Prefer the full results (with crop_b64) saved right after pipeline if available
      try {
        const full = localStorage.getItem(SESSION_KEY(sessionId) + "_full");
        if (full) {
          const fullParsed = JSON.parse(full);
          setResults(fullParsed.results as DigitResult[]);
          // Clean up the large _full key after reading
          localStorage.removeItem(SESSION_KEY(sessionId) + "_full");
        } else {
          setResults(parsed.results as DigitResult[]);
        }
      } catch {
        setResults(parsed.results as DigitResult[]);
      }

      setLoaded(true);
    } catch {
      router.replace("/");
    }
  }, [sessionId, router]);

  // ── Re-fetch segments + full results (with crop_b64) from server ─────────
  useEffect(() => {
    if (!dxfPath) return;

    // Re-fetch full results to restore crop_b64 images (stripped from localStorage)
    fetch("/api/results")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.results?.length) {
          // Merge server crop_b64 into local results (preserving local corrections)
          setResults((prev) =>
            prev.map((r) => {
              const serverR = (data.results as DigitResult[]).find(
                (s) => s.digit_id === r.digit_id,
              );
              return serverR ? { ...r, crop_b64: serverR.crop_b64 } : r;
            }),
          );
        }
      })
      .catch(() => {});

    // Re-fetch segments for the map canvas
    fetch("/api/dxf_segments")
      .then((r) => {
        if (!r.ok) throw new Error("no_dxf");
        return r.json();
      })
      .then((data) => {
        if (data.segments && typeof data.segments === "object") {
          setLayeredSegments(data.segments);
          setVisibleLayers(new Set(Object.keys(data.segments)));
          const flat: Segment[] = [];
          for (const segs of Object.values(data.segments) as Segment[][]) {
            flat.push(...segs);
          }
          setSegments(flat);
        }
      })
      .catch(() => {})
      .finally(() => setSegmentsFetching(false));
  }, [dxfPath]);

  // ── Auto-save on changes ─────────────────────────────────────────────────
  useEffect(() => {
    if (!loaded || !dxfPath || !sessionId) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      try {
        const lightResults = results.map(({ crop_b64: _c, ...r }) => r);
        localStorage.setItem(
          SESSION_KEY(sessionId),
          JSON.stringify({ dxfPath, results: lightResults, layers, globalBoundary, isMaskEnabled }),
        );
      } catch {
        // quota exceeded
      }
    }, 500);
  }, [results, dxfPath, sessionId, loaded, layers, globalBoundary, isMaskEnabled]);

  // ── Sync results to in-memory session cache ──────────────────────────────
  useEffect(() => {
    if (dxfPath && results.length > 0) {
      setCache(dxfPath, { results });
    }
  }, [results, dxfPath, setCache]);

  const handleCacheUpdate = useCallback(
    (path: string, data: Parameters<typeof setCache>[1]) => {
      setCache(path, data);
      if (data.boundary !== undefined) setGlobalBoundary(data.boundary ?? null);
    },
    [setCache],
  );

  const handleExport = useCallback(
    async (type: ExportType) => {
      if (exporting) return;
      setExporting(type);

      try {
        if (type === "pdf") {
          pdfExportRef.current?.();
          setExporting(null);
          return;
        }

        const corrections: Record<number, string | null> = {};
        const activeResults =
          isMaskEnabled && globalBoundary
            ? results.filter((r) => isPointInPolygon(r.center_x, r.center_y, globalBoundary))
            : results;
        activeResults.forEach((r) => { corrections[r.digit_id] = r.corrected_value; });

        let endpoint = "";
        let body: Record<string, unknown> = {};

        switch (type) {
          case "all":
            endpoint = "/api/export/all";
            body = { corrections, cable_spans: cableSpans };
            break;
          case "ocr":
            endpoint = "/api/export";
            body = { corrections };
            break;
          case "equipment":
            endpoint = "/api/export/equipment";
            break;
          case "poles":
            endpoint = "/api/pole_tags/export";
            break;
          case "polemaster": {
            pendingExportRef.current = { corrections, cableSpans };
            setProjectsLoading(true);
            setProjectPickerOpen(true);
            setSelectedProjectId(null);
            setExporting(null);
            try {
              const pRes = await fetch("/api/projects");
              const pData = await pRes.json();
              setProjects(pData.projects || []);
              if (pData.projects?.length === 1) setSelectedProjectId(pData.projects[0].id);
            } catch {
              alert("Failed to load projects from Planner API.");
              setProjectPickerOpen(false);
            } finally {
              setProjectsLoading(false);
            }
            return;
          }
        }

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (data.error) { alert("Export failed: " + data.error); return; }
        window.location.href = "/api/download?file=" + encodeURIComponent(data.path);
      } finally {
        setExporting(null);
      }
    },
    [exporting, results, isMaskEnabled, globalBoundary, cableSpans],
  );

  const handlePolemasterConfirm = useCallback(async () => {
    if (!selectedProjectId || !pendingExportRef.current) return;
    const { corrections, cableSpans: spans } = pendingExportRef.current;
    setProjectPickerOpen(false);
    setExporting("polemaster");
    try {
      const res = await fetch("/api/export/polemaster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ corrections, cable_spans: spans, project_id: selectedProjectId }),
      });
      const data = await res.json();
      if (data.error) { alert("Export failed: " + data.error); return; }
      const r = data.result || {};
      alert(
        `Pole Master Push Complete!\n\nNode ID: ${r.node_id || "N/A"}\nPoles Created: ${r.poles_created || 0}` +
        (r.poles_failed > 0 ? ` (${r.poles_failed} failed)` : "") +
        `\nSpans Created: ${r.spans_created || 0}` +
        (r.spans_failed > 0 ? `\nSpans Failed: ${r.spans_failed}` : ""),
      );
    } finally {
      setExporting(null);
      pendingExportRef.current = null;
    }
  }, [selectedProjectId]);

  const handleStartOver = useCallback(() => {
    router.push("/");
  }, [router]);

  const handleSpansChange = useCallback((spans: CableSpanExport[]) => {
    setCableSpans(spans);
  }, []);

  if (!loaded || segmentsFetching) {
    return (
      <div className="flex flex-col h-screen overflow-hidden items-center justify-center gap-3 bg-[#f1f5f9]">
        <div className="w-8 h-8 rounded-full border-4 border-accent border-t-transparent animate-spin" />
        <p className="text-sm text-muted font-medium">Loading session…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Project Picker Modal */}
      {projectPickerOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-xl w-80 p-5 flex flex-col gap-4">
            <div>
              <p className="text-sm font-bold text-[#1e293b]">Select Project</p>
              <p className="text-xs text-muted mt-0.5">Choose which Planner project to export to.</p>
            </div>
            {projectsLoading ? (
              <p className="text-xs text-muted text-center py-4">Loading projects…</p>
            ) : projects.length === 0 ? (
              <p className="text-xs text-red-500 text-center py-4">No projects found.</p>
            ) : (
              <select
                className="w-full border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-accent"
                value={selectedProjectId ?? ""}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
              >
                <option value="" disabled>— Select a project —</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setProjectPickerOpen(false); pendingExportRef.current = null; }}
                className="px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-surface-2 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handlePolemasterConfirm}
                disabled={!selectedProjectId || projectsLoading}
                className="px-3 py-1.5 text-xs rounded-lg bg-accent text-white font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      <Header
        step={3}
        onBack={handleStartOver}
        exporting={exporting}
        onExport={handleExport}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Tab bar */}
        <div className="flex items-center justify-between px-4 pt-2 bg-surface border-b border-border shrink-0">
          <div className="flex items-center gap-1">
            {TABS.map(({ key, label, icon }) => (
              <button
                key={key}
                onClick={() => setMapTab(key)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-all
                  ${mapTab === key
                    ? "text-accent border-accent bg-accent-light"
                    : "text-muted border-transparent hover:text-[#1e293b] hover:bg-surface-2"
                  }`}
              >
                <span>{icon}</span>
                {label}
              </button>
            ))}
          </div>

          {globalBoundary && (
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-muted">Boundary Mask:</span>
              <button
                onClick={() => setIsMaskEnabled(!isMaskEnabled)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 ${
                  isMaskEnabled ? "bg-green-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    isMaskEnabled ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </button>
              <span className="text-[10px] font-mono text-muted w-8">
                {isMaskEnabled ? "ON" : "OFF"}
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className={`flex-1 flex overflow-hidden ${mapTab === "review" ? "" : "hidden"}`}>
            <ReviewLayout
              dxfPath={dxfPath}
              results={results}
              setResults={setResults}
              segments={segments}
              boundary={globalBoundary}
              isMaskEnabled={isMaskEnabled}
              onSwitchToDxf={() => setMapTab("dxf")}
              layeredSegments={layeredSegments}
              visibleLayers={visibleLayers}
              onSetVisibleLayers={setVisibleLayers}
            />
          </div>

          <div className={`flex-1 flex overflow-hidden ${mapTab === "dxf" ? "" : "hidden"}`}>
            <DxfViewer
              dxfPath={dxfPath}
              ocrResults={results}
              isActive={mapTab === "dxf"}
              onExportPdfRef={pdfExportRef}
              boundary={globalBoundary}
              isMaskEnabled={isMaskEnabled}
              onSpansChange={handleSpansChange}
            />
          </div>

          <div className={`flex-1 flex overflow-hidden ${mapTab === "equipment" ? "" : "hidden"}`}>
            <EquipmentLayout
              dxfPath={dxfPath}
              layers={layers}
              segments={segments}
              cachedData={getCache(dxfPath)}
              onCacheUpdate={(data) => handleCacheUpdate(dxfPath, data)}
              isActive={mapTab === "equipment"}
              boundary={globalBoundary}
              isMaskEnabled={isMaskEnabled}
            />
          </div>

          <div className={`flex-1 flex overflow-hidden ${mapTab === "pole" ? "" : "hidden"}`}>
            <PoleLayout
              dxfPath={dxfPath}
              allLayers={layers}
              layerSegments={{ all: segments }}
              cachedData={getCache(dxfPath)}
              onCacheUpdate={(data) => handleCacheUpdate(dxfPath, data)}
              isActive={mapTab === "pole"}
              boundary={globalBoundary}
              isMaskEnabled={isMaskEnabled}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
