"use client";

import { useEffect } from "react";
import { createElement } from "react";

export function DentalModelViewer() {
  useEffect(() => {
    void import("@google/model-viewer");
  }, []);

  return (
    <div className="dental-model-stage">
      {createElement("model-viewer", {
        class: "dental-model",
        src: "/assets/animations/SV-Arch-Emerald.glb",
        poster: "/assets/animations/SV-Arch-Emerald.png",
        alt: "Interactive 3D model of a dental arch. Drag to rotate and use controls to zoom.",
        "camera-controls": "",
        "auto-rotate": "",
        "rotation-per-second": "12deg",
        "interaction-prompt": "when-focused",
        "shadow-intensity": "0.65",
        loading: "eager",
      }, createElement("span", { slot: "progress-bar", "aria-hidden": "true" }))}
      <span className="model-hint">Drag to rotate · Scroll to zoom</span>
    </div>
  );
}
