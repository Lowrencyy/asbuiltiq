"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { PoleTag } from "../../types";

interface Props {
  tags: PoleTag[];
  onRename: (poleId: number, name: string) => void;
  onDelete: (poleId: number) => Promise<void>;
  onClose: () => void;
  mode: "uncertain" | "all";
}

function confColor(conf: number | null) {
  if (conf === null || conf === undefined) return "text-muted";
  if (conf >= 0.8) return "text-[#15803d]";
  if (conf >= 0.6) return "text-[#92400e]";
  return "text-[#b91c1c]";
}

export default function PoleReviewModal({ tags, onRename, onDelete, onClose, mode }: Props) {
  const queue =
    mode === "all"
      ? tags.filter((t) => t.source === "stroke" && t.ocr_conf !== null)
      : tags.filter((t) => t.needs_review && t.source === "stroke");

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const current = queue[idx];

  useEffect(() => {
    setInput(current?.name ?? "");
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 50);
  }, [idx, current?.name]);

  const accept = useCallback(() => {
    if (!current) return;
    const val = input.trim().toUpperCase();
    if (val && val !== current.name) onRename(current.pole_id, val);
    if (idx + 1 >= queue.length) onClose();
    else setIdx((i) => i + 1);
  }, [current, input, idx, queue.length, onRename, onClose]);

  const skip = useCallback(() => {
    if (idx + 1 >= queue.length) onClose();
    else setIdx((i) => i + 1);
  }, [idx, queue.length, onClose]);

  const handleDelete = useCallback(async () => {
    if (!current) return;
    await onDelete(current.pole_id);
    if (idx + 1 >= queue.length) onClose();
    else setIdx((i) => i + 1);
  }, [current, idx, queue.length, onDelete, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); accept(); }
    if (e.key === "Tab")   { e.preventDefault(); skip(); }
  };

  if (!current || queue.length === 0) return null;

  const conf = current.ocr_conf ?? null;
  const confPct = conf !== null ? Math.round(conf * 100) : null;

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.6)] flex items-center justify-center z-50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-surface rounded-2xl p-8 max-w-sm w-[90%] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[#f59e0b]/15 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-[#f59e0b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <h2 className="text-sm font-bold">
              {mode === "all" ? "Check All Pole Readings" : "Check Uncertain Poles"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-surface-2 hover:bg-border flex items-center justify-center text-sm transition-colors"
          >✕</button>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs text-muted">
            {idx + 1} of {queue.length} {mode === "all" ? "poles" : "uncertain poles"}
          </p>
          {confPct !== null && (
            <span className={`text-xs font-semibold ${confColor(conf)}`}>
              {confPct}% confidence
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-surface-2 rounded-full mb-5 overflow-hidden">
          <div
            className="h-full bg-[#f59e0b] rounded-full transition-all duration-300"
            style={{ width: `${((idx + 1) / queue.length) * 100}%` }}
          />
        </div>

        {/* Crop image */}
        {current.crop_b64 ? (
          <img
            src={`data:image/png;base64,${current.crop_b64}`}
            alt="pole crop"
            className="w-full max-h-40 bg-black rounded-xl object-contain mx-auto mb-4"
            style={{ imageRendering: "auto" }}
          />
        ) : (
          <div className="w-full h-28 bg-surface-2 rounded-xl flex items-center justify-center mx-auto mb-4 border border-border">
            <span className="text-xs text-muted">No crop image</span>
          </div>
        )}

        {/* Current reading */}
        <div className="text-center mb-4">
          <p className="text-xs text-muted mb-1">OCR read this as:</p>
          <p className={`font-mono text-3xl font-bold ${current.needs_review ? "text-[#f59e0b]" : "text-[#1e293b]"}`}>
            {current.name || "—"}
          </p>
          {current.needs_review && (
            <p className="text-[10px] text-[#b91c1c] mt-1 font-semibold">⚠ Low confidence — needs review</p>
          )}
        </div>

        {/* Correction input */}
        <p className="text-xs font-semibold text-muted text-center mb-2">
          Edit the pole name if wrong, then Accept:
        </p>
        <input
          ref={inputRef}
          type="text"
          placeholder="Pole name…"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          onKeyDown={handleKeyDown}
          className="w-full bg-surface-2 border-2 border-border rounded-xl px-3 py-3
            font-mono text-xl text-center outline-none focus:border-[#f59e0b] transition-colors mb-3 uppercase"
        />

        <div className="flex gap-2">
          <button
            onClick={accept}
            className="flex-1 py-3 bg-[#f59e0b] hover:bg-[#d97706] text-white rounded-xl font-semibold text-sm transition-colors"
          >
            ✓ Accept
          </button>
          <button
            onClick={skip}
            className="px-4 py-3 bg-surface-2 text-muted rounded-xl text-sm hover:bg-border transition-colors"
          >
            Skip →
          </button>
          <button
            onClick={handleDelete}
            title="Delete this pole"
            className="px-3 py-3 bg-red-50 text-red-500 hover:bg-red-100 rounded-xl text-sm transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
            </svg>
          </button>
        </div>
        <p className="text-[10px] text-muted-2 text-center mt-2.5">
          Enter = Accept · Tab = Skip
        </p>
      </div>
    </div>
  );
}
