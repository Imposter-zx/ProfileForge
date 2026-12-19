// components/templates/TemplatePreviewModal.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Monitor,
  Smartphone,
  Code2,
  Palette,
  AlertCircle,
  Check,
  Copy,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Select } from "@/components/ui/Select";
import { MarkdownRenderer } from "@/components/studio/MarkdownRenderer";
import {
  TEMPLATE_PRESETS,
  applyThemeToSections,
  type BadgeStyleOption,
  type TemplatePresetId,
  type TemplateThemeConfig,
} from "@/lib/readme/template-presets";
import { getTemplateMetadata, type StarterTemplate } from "@/lib/readme/templates";
import { compileReadmeMarkdown } from "@/lib/readme/compiler";
import { useStore } from "@/lib/store";

export interface TemplatePreviewModalProps {
  template: StarterTemplate | null;
  onClose: () => void;
  onConfirmApply: (
    templateId: string,
    overrides?: Partial<TemplateThemeConfig>
  ) => void;
}

export function TemplatePreviewModal({
  template,
  onClose,
  onConfirmApply,
}: TemplatePreviewModalProps) {
  const { username, theme, sections } = useStore();
  const [viewTab, setViewTab] = useState<"desktop" | "mobile" | "raw">(
    "desktop"
  );
  const [selectedPresetId, setSelectedPresetId] =
    useState<TemplatePresetId | null>(null);
  const [badgeStyle, setBadgeStyle] = useState<BadgeStyleOption | null>(null);
  const [primaryHex, setPrimaryHex] = useState<string>("");
  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);

  const meta = useMemo(
    () => (template ? getTemplateMetadata(template) : null),
    [template]
  );

  const activePresetId =
    selectedPresetId ?? meta?.themeConfig.presetId ?? "midnight-cyber";
  const activeBadgeStyle =
    badgeStyle ?? meta?.themeConfig.badgeStyle ?? "for-the-badge";

  const customizationOverrides = useMemo<
    Partial<TemplateThemeConfig> | undefined
  >(() => {
    if (!selectedPresetId && !badgeStyle && !primaryHex) return undefined;
    return {
      presetId: activePresetId,
      badgeStyle: activeBadgeStyle,
      ...(primaryHex ? { primaryColor: primaryHex.replace(/^#/, "") } : {}),
    };
  }, [selectedPresetId, badgeStyle, primaryHex, activePresetId, activeBadgeStyle]);

  const previewMarkdown = useMemo(() => {
    if (!template) return "";
    let secs = template.createSections({
      username: username || "octocat",
      name: username || "Developer",
    });
    if (customizationOverrides) {
      secs = applyThemeToSections(secs, customizationOverrides);
    }
    return compileReadmeMarkdown(secs);
  }, [template, username, customizationOverrides]);

  const handleClose = () => {
    setSelectedPresetId(null);
    setBadgeStyle(null);
    setPrimaryHex("");
    setConfirmingOverwrite(false);
    onClose();
  };

  const handleApplyClick = () => {
    if (!template) return;
    if (sections.length > 0 && !confirmingOverwrite) {
      setConfirmingOverwrite(true);
      return;
    }
    onConfirmApply(template.id, customizationOverrides);
    handleClose();
  };

  const handleCopyRaw = async () => {
    try {
      await navigator.clipboard.writeText(previewMarkdown);
      setCopiedRaw(true);
      setTimeout(() => setCopiedRaw(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      isOpen={Boolean(template)}
      onClose={handleClose}
      title={template?.name || "Template Preview"}
      subtitle={template?.description}
      maxWidth="4xl"
    >
      {template && (
        <div className="space-y-4">
          {/* Controls Bar: View Mode + Live Preset + Badge Style */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
            <Tabs
              ariaLabel="Preview mode"
              value={viewTab}
              onChange={setViewTab}
              options={[
                {
                  id: "desktop",
                  label: "Desktop",
                  icon: <Monitor className="w-3.5 h-3.5" />,
                },
                {
                  id: "mobile",
                  label: "Mobile",
                  icon: <Smartphone className="w-3.5 h-3.5" />,
                },
                {
                  id: "raw",
                  label: "Raw Markdown",
                  icon: <Code2 className="w-3.5 h-3.5" />,
                },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Palette className="w-3.5 h-3.5 text-indigo-400" />
                <span>Preset:</span>
              </div>
              <div className="w-40">
                <Select
                  aria-label="Theme preset"
                  value={activePresetId}
                  onChange={(e) => {
                    setSelectedPresetId(e.target.value as TemplatePresetId);
                    setPrimaryHex("");
                  }}
                  options={TEMPLATE_PRESETS.map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  className="!py-1 !text-xs"
                />
              </div>
              <div className="w-36">
                <Select
                  aria-label="Badge style"
                  value={activeBadgeStyle}
                  onChange={(e) =>
                    setBadgeStyle(e.target.value as BadgeStyleOption)
                  }
                  options={[
                    { value: "for-the-badge", label: "For the Badge" },
                    { value: "flat-square", label: "Flat Square" },
                    { value: "flat", label: "Flat" },
                    { value: "plastic", label: "Plastic" },
                  ]}
                  className="!py-1 !text-xs"
                />
              </div>
            </div>
          </div>

          {/* Live Preview Surface */}
          <div
            className={`max-h-[430px] overflow-y-auto rounded-xl border p-5 ${
              theme === "light"
                ? "border-[#d0d7de] bg-white"
                : "border-[#30363d] bg-[#0d1117]"
            }`}
          >
            {viewTab === "raw" ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-400">
                    100% GitHub-compatible Markdown output
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyRaw}
                    leftIcon={
                      copiedRaw ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    {copiedRaw ? "Copied" : "Copy Markdown"}
                  </Button>
                </div>
                <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                  {previewMarkdown}
                </pre>
              </div>
            ) : (
              <div
                className={`mx-auto transition-all ${
                  viewTab === "mobile"
                    ? "max-w-[390px] border border-slate-700/60 rounded-xl p-4"
                    : "max-w-3xl"
                }`}
              >
                <MarkdownRenderer markdown={previewMarkdown} theme={theme} />
              </div>
            )}
          </div>

          {/* Explicit Confirmation Banner before replacing existing workspace */}
          {confirmingOverwrite && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2 text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  This will replace your current {sections.length} workspace
                  sections with <strong>{template.name}</strong>. A recoverable
                  backup is saved automatically and you can Undo anytime.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmingOverwrite(false)}
                className="text-slate-400 hover:text-white underline shrink-0 self-end sm:self-center"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              GitHub Markdown safe • Instant Undo &amp; Workspace Backup
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Close
              </Button>
              <Button
                variant="glow"
                size="sm"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={handleApplyClick}
              >
                {confirmingOverwrite
                  ? "Confirm & Open in Studio"
                  : "Apply & Open in Studio"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
