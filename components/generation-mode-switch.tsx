"use client";

import { Brain, Zap } from "lucide-react";

import { GenerationMode } from "@/types/research-session";

type GenerationModeSwitchProps = {
  value: GenerationMode;
  onChange: (value: GenerationMode) => void;
  disabled?: boolean;
};

export function GenerationModeSwitch({ value, onChange, disabled }: GenerationModeSwitchProps) {
  return (
    <div className="mode-switch" role="tablist" aria-label="生成モード">
      <button
        className={`mode-switch-option ${value === "fast" ? "is-active" : ""}`}
        type="button"
        role="tab"
        aria-selected={value === "fast"}
        disabled={disabled}
        onClick={() => onChange("fast")}
      >
        <Zap size={15} />
        高速
      </button>
      <button
        className={`mode-switch-option ${value === "thinking" ? "is-active" : ""}`}
        type="button"
        role="tab"
        aria-selected={value === "thinking"}
        disabled={disabled}
        onClick={() => onChange("thinking")}
      >
        <Brain size={15} />
        Thinking
      </button>
    </div>
  );
}
