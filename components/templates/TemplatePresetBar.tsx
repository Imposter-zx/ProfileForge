// components/templates/TemplatePresetBar.tsx
"use client";

import React, { useState } from "react";
import { Palette, Check } from "lucide-react";
import {
  TEMPLATE_PRESETS,
  type BadgeStyleOption,
  type HeaderStyleOption,
  type TemplatePresetId,
} from "@/lib/readme/template-presets";
import { useStore } from "@/lib/store";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";

export interface TemplatePresetBarProps {
  onApplied?: (label: string) => void;
}

export function TemplatePresetBar({ onApplied }: TemplatePresetBarProps) {
  const { activePresetId, applyThemePreset, applyCustomTheme } = useStore();
  const [badgeStyle, setBadgeStyle] =
    useState<BadgeStyleOption>("for-the-badge");
  const [headerStyle, setHeaderStyle] = useState<HeaderStyleOption>("waving");
  const [primaryColor, setPrimaryColor] = useState("00F2FE");
  const [secondaryColor, setSecondaryColor] = useState("4FACFE");

  const handlePresetClick = (presetId: TemplatePresetId, name: string) => {
    const preset = TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setPrimaryColor(preset.theme.primaryColor);
      setSecondaryColor(preset.theme.secondaryColor);
      setBadgeStyle(preset.theme.badgeStyle);
      setHeaderStyle(preset.theme.headerStyle);
    }
    applyThemePreset(presetId);
    onApplied?.(`Applied "${name}" preset`);
  };

  const handleApplyCustom = () => {
    applyCustomTheme({
      primaryColor,
      secondaryColor,
      accentColor: primaryColor,
      badgeStyle,
      headerStyle,
    });
    onApplied?.("Applied custom README theme settings");
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Palette className="w-4 h-4 text-indigo-400" />
          <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
            Reusable Theme Presets
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {TEMPLATE_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetClick(preset.id, preset.name)}
                className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                  isActive
                    ? "border-indigo-500 bg-indigo-500/10"
                    : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                }`}
              >
                <div
                  className="w-7 h-7 rounded-lg shrink-0 border border-white/10 mt-0.5"
                  style={{
                    background: `linear-gradient(135deg, #${preset.theme.primaryColor}, #${preset.theme.secondaryColor})`,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      {preset.name}
                    </span>
                    {isActive && (
                      <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-800 space-y-3">
        <h4 className="text-xs font-semibold text-slate-200">
          Fine-Tune GitHub Markdown Styles
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Primary Color
            </label>
            <input
              type="color"
              value={`#${primaryColor}`}
              onChange={(e) =>
                setPrimaryColor(e.target.value.replace("#", "").toUpperCase())
              }
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-900 cursor-pointer p-1"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Secondary Color
            </label>
            <input
              type="color"
              value={`#${secondaryColor}`}
              onChange={(e) =>
                setSecondaryColor(e.target.value.replace("#", "").toUpperCase())
              }
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-900 cursor-pointer p-1"
            />
          </div>
          <Select
            label="Badge Style"
            value={badgeStyle}
            onChange={(e) => setBadgeStyle(e.target.value as BadgeStyleOption)}
            options={[
              { value: "for-the-badge", label: "For the Badge" },
              { value: "flat-square", label: "Flat Square" },
              { value: "flat", label: "Flat" },
              { value: "plastic", label: "Plastic" },
              { value: "social", label: "Social" },
            ]}
          />
          <Select
            label="Header Banner"
            value={headerStyle}
            onChange={(e) =>
              setHeaderStyle(e.target.value as HeaderStyleOption)
            }
            options={[
              { value: "waving", label: "Waving" },
              { value: "soft", label: "Soft" },
              { value: "wave", label: "Wave" },
              { value: "shark", label: "Shark" },
              { value: "rect", label: "Rect" },
              { value: "rounded", label: "Rounded" },
              { value: "slice", label: "Slice" },
            ]}
          />
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-500">
            Updates banners, badges, and GitHub stats widgets cleanly (Undo supported).
          </span>
          <Button variant="primary" size="sm" onClick={handleApplyCustom}>
            Apply Custom Styles
          </Button>
        </div>
      </div>
    </div>
  );
}
