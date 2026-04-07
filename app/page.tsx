"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { DigitResult, Segment, Step } from "./types";
import { usePipeline } from "./hooks/usePipeline";
import Header from "./components/Header";
import LoadScreen from "./components/LoadScreen";
import ProcessingScreen from "./components/ProcessingScreen";
import { generateSessionId, SESSION_KEY } from "./lib/utils";

export default function Home() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [dxfPath, setDxfPath] = useState<string>("");
  const [layers, setLayers] = useState<string[]>([]);

  const pipeline = usePipeline();

  const handleStartProcessing = useCallback(
    async (opts: { dxfPath: string; layers: string[]; allLayers: string[] }) => {
      setDxfPath(opts.dxfPath);
      setLayers(opts.allLayers);
      setStep(2);
      await pipeline.run(opts);
    },
    [pipeline],
  );

  // When pipeline finishes, save session and navigate to /{sessionId}
  useEffect(() => {
    if (step === 2 && pipeline.status === "done" && pipeline.results.length > 0) {
      const sessionId = generateSessionId(dxfPath);
      const lightResults = (pipeline.results as DigitResult[]).map(
        ({ crop_b64: _c, ...r }) => r,
      );
      try {
        localStorage.setItem(
          SESSION_KEY(sessionId),
          JSON.stringify({
            dxfPath,
            results: lightResults,
            layers,
            globalBoundary: null,
            isMaskEnabled: true,
          }),
        );
      } catch {
        // quota exceeded — navigate anyway, segments will load from server
      }
      // Also keep crop_b64 in the in-memory results for the session page initial load
      // (they'll be stripped on next save)
      try {
        const fullKey = SESSION_KEY(sessionId) + "_full";
        localStorage.setItem(
          fullKey,
          JSON.stringify({ results: pipeline.results, segments: pipeline.segments }),
        );
      } catch {
        // too large — skip
      }
      router.push("/" + sessionId);
    } else if (step === 2 && pipeline.status === "error") {
      pipeline.reset();
      setStep(1);
    }
  }, [
    step,
    pipeline.status,
    pipeline.results,
    pipeline.segments,
    pipeline,
    dxfPath,
    layers,
    router,
  ]);

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Header step={step} exporting={null} onExport={() => {}} />
      {step === 1 && <LoadScreen onStartProcessing={handleStartProcessing} />}
      {step === 2 && (
        <ProcessingScreen
          progress={pipeline.progress}
          total={pipeline.total}
          status={pipeline.status}
          step={pipeline.step}
          stepLabel={pipeline.stepLabel}
        />
      )}
    </div>
  );
}
