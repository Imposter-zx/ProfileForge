// lib/github/profile-insights.ts
/**
 * Explainable GitHub Profile Completeness Analyzer.
 * All scores are calculated strictly from real, available GitHub profile & repo data
 * using transparent rules. Not an official GitHub metric.
 */

export interface CompletenessCategory {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  status: "complete" | "partial" | "missing";
  detail: string;
}

export interface ProfileCompletenessReport {
  overallScore: number; // 0..100
  categories: CompletenessCategory[];
  missingInformation: string[];
  recommendations: string[];
  disclaimer: string;
}

export interface ProfileScanInput {
  login: string;
  name?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  location?: string | null;
  company?: string | null;
  blog?: string | null;
  email?: string | null;
  twitterUsername?: string | null;
  hasProfileReadme?: boolean;
  publicReposCount?: number;
  reposWithDescription?: number;
  reposWithTopics?: number;
  reposWithLicense?: number;
}

export function analyzeProfileCompleteness(
  input: ProfileScanInput
): ProfileCompletenessReport {
  const categories: CompletenessCategory[] = [];
  const missingInformation: string[] = [];
  const recommendations: string[] = [];

  // 1. Profile Image (10 pts)
  const hasAvatar = Boolean(input.avatarUrl && !input.avatarUrl.includes("identicon"));
  categories.push({
    id: "avatar",
    label: "Profile Image",
    score: hasAvatar ? 10 : 0,
    maxScore: 10,
    status: hasAvatar ? "complete" : "missing",
    detail: hasAvatar ? "Avatar image detected." : "No custom profile image detected.",
  });
  if (!hasAvatar) {
    missingInformation.push("Custom profile avatar");
    recommendations.push("Upload a clear avatar or brand mark to your GitHub profile.");
  }

  // 2. Display Name & Bio (20 pts)
  const hasName = Boolean(input.name?.trim());
  const bioLen = input.bio?.trim().length ?? 0;
  const bioScore = (hasName ? 10 : 0) + (bioLen >= 20 ? 10 : bioLen > 0 ? 5 : 0);
  categories.push({
    id: "identity",
    label: "Display Name & Bio",
    score: bioScore,
    maxScore: 20,
    status: bioScore === 20 ? "complete" : bioScore > 0 ? "partial" : "missing",
    detail:
      bioScore === 20
        ? "Name and concise bio are configured."
        : "Add a full display name and clear 1-sentence bio (20+ characters).",
  });
  if (!hasName) {
    missingInformation.push("Display name");
    recommendations.push("Set a public display name so collaborators recognize you.");
  }
  if (bioLen < 20) {
    missingInformation.push(bioLen === 0 ? "Profile bio" : "Detailed bio description");
    recommendations.push("Expand your bio to highlight your role, stack, or focus.");
  }

  // 3. Location, Company & Contact Links (20 pts)
  const hasLocation = Boolean(input.location?.trim());
  const hasCompany = Boolean(input.company?.trim());
  const hasWebsite = Boolean(input.blog?.trim());
  const hasSocial = Boolean(input.twitterUsername?.trim() || input.email?.trim());
  const linksScore =
    (hasLocation ? 5 : 0) +
    (hasCompany ? 5 : 0) +
    (hasWebsite ? 5 : 0) +
    (hasSocial ? 5 : 0);

  categories.push({
    id: "links",
    label: "Location & Links",
    score: linksScore,
    maxScore: 20,
    status: linksScore >= 15 ? "complete" : linksScore > 0 ? "partial" : "missing",
    detail: `${[hasLocation && "Location", hasCompany && "Company", hasWebsite && "Website", hasSocial && "Social/Email"].filter(Boolean).length}/4 optional profile fields set.`,
  });
  if (!hasWebsite) {
    missingInformation.push("Website / portfolio URL");
    recommendations.push("Add a portfolio, blog, or LinkedIn link in your GitHub profile.");
  }
  if (!hasLocation) missingInformation.push("Location");
  if (!hasSocial) {
    missingInformation.push("Public social link or email");
    recommendations.push("Add a public contact method (email or social handle).");
  }

  // 4. Profile README (20 pts)
  const hasReadme = Boolean(input.hasProfileReadme);
  categories.push({
    id: "readme",
    label: "Profile README",
    score: hasReadme ? 20 : 0,
    maxScore: 20,
    status: hasReadme ? "complete" : "missing",
    detail: hasReadme
      ? `Special repository ${input.login}/${input.login} contains README.md.`
      : `Special repository ${input.login}/${input.login} README.md not detected.`,
  });
  if (!hasReadme) {
    missingInformation.push(`Profile README (${input.login}/${input.login})`);
    recommendations.push(
      `Create public repository "${input.login}/${input.login}" and publish a README.md with ProfileForge.`
    );
  }

  // 5. Repository Descriptions & Quality (15 pts)
  const repoCount = Math.max(0, input.publicReposCount ?? 0);
  const descRatio =
    repoCount > 0 ? Math.min(1, (input.reposWithDescription ?? 0) / repoCount) : 0;
  const descScore = Math.round(descRatio * 15);
  categories.push({
    id: "repo-descriptions",
    label: "Repository Descriptions",
    score: descScore,
    maxScore: 15,
    status: descScore >= 12 ? "complete" : descScore > 0 ? "partial" : "missing",
    detail:
      repoCount > 0
        ? `${input.reposWithDescription ?? 0}/${repoCount} repositories include descriptions.`
        : "No public repositories available to evaluate.",
  });
  if (repoCount > 0 && descRatio < 0.7) {
    recommendations.push("Add concise descriptions to your public repositories.");
  }

  // 6. Repository Topics & Licenses (15 pts)
  const topicRatio =
    repoCount > 0 ? Math.min(1, (input.reposWithTopics ?? 0) / repoCount) : 0;
  const licenseRatio =
    repoCount > 0 ? Math.min(1, (input.reposWithLicense ?? 0) / repoCount) : 0;
  const orgScore = Math.round(topicRatio * 8 + licenseRatio * 7);
  categories.push({
    id: "repo-metadata",
    label: "Topics & Licenses",
    score: orgScore,
    maxScore: 15,
    status: orgScore >= 12 ? "complete" : orgScore > 0 ? "partial" : "missing",
    detail:
      repoCount > 0
        ? `${input.reposWithTopics ?? 0} with topics, ${input.reposWithLicense ?? 0} with licenses.`
        : "No public repositories available to evaluate.",
  });
  if (repoCount > 0 && topicRatio < 0.5) {
    recommendations.push("Tag key repositories with relevant GitHub topics for discoverability.");
  }
  if (repoCount > 0 && licenseRatio < 0.5) {
    recommendations.push("Add an open-source license (e.g. MIT) to shareable repositories.");
  }

  const overallScore = categories.reduce((sum, c) => sum + c.score, 0);

  return {
    overallScore,
    categories,
    missingInformation,
    recommendations,
    disclaimer:
      "This completeness score is calculated by ProfileForge from publicly available metadata rules. It is not an official GitHub score.",
  };
}
