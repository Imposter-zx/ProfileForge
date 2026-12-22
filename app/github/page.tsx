// app/github/page.tsx
"use client";

import React, { useState } from "react";
import { User, Search, BookOpen } from "lucide-react";
import { Navbar } from "@/components/navigation/Navbar";
import { Tabs } from "@/components/ui/Tabs";
import { GitHubConnectCard } from "@/components/github/GitHubConnectCard";
import { ProfileScannerDashboard } from "@/components/github/ProfileScannerDashboard";
import { RepositoryInsightsPanel } from "@/components/github/RepositoryInsightsPanel";

type HubTab = "account" | "scanner" | "repos";

export default function GitHubHubPage() {
  const [tab, setTab] = useState<HubTab>("scanner");

  return (
    <div className="flex flex-col min-h-screen bg-[#090a0f] text-slate-100">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-indigo-400">
            Phase 6 — GitHub Integration
          </span>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            GitHub Hub &amp; Insights
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Connect your GitHub account, analyze profile completeness from real
            metadata, and inspect repository health before publishing your README.
          </p>
        </div>

        <Tabs
          ariaLabel="GitHub Hub sections"
          value={tab}
          onChange={setTab}
          options={[
            {
              id: "scanner",
              label: "Profile Scanner",
              icon: <Search className="w-3.5 h-3.5" />,
            },
            {
              id: "repos",
              label: "Repository Insights",
              icon: <BookOpen className="w-3.5 h-3.5" />,
            },
            {
              id: "account",
              label: "Account & Connection",
              icon: <User className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {tab === "account" && <GitHubConnectCard />}
        {tab === "scanner" && <ProfileScannerDashboard />}
        {tab === "repos" && <RepositoryInsightsPanel />}
      </main>
    </div>
  );
}
