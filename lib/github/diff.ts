// lib/github/diff.ts
/**
 * Pure line-by-line diff utility for comparing current vs proposed README.md
 * before explicit user confirmation to publish on GitHub.
 */

export interface DiffLine {
  type: "added" | "removed" | "unchanged";
  content: string;
  oldLine?: number;
  newLine?: number;
}

export interface DiffSummary {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  hasChanges: boolean;
}

export function computeLineDiff(
  currentText: string,
  proposedText: string
): DiffSummary {
  const oldLines = currentText ? currentText.replace(/\r\n/g, "\n").split("\n") : [];
  const newLines = proposedText ? proposedText.replace(/\r\n/g, "\n").split("\n") : [];

  const n = oldLines.length;
  const m = newLines.length;

  // Guard against huge O(n*m) memory allocations on very large READMEs
  if (n * m > 400_000) {
    const lines: DiffLine[] = [
      ...oldLines.map((content, idx) => ({
        type: "removed" as const,
        content,
        oldLine: idx + 1,
      })),
      ...newLines.map((content, idx) => ({
        type: "added" as const,
        content,
        newLine: idx + 1,
      })),
    ];
    return {
      lines,
      addedCount: newLines.length,
      removedCount: oldLines.length,
      unchangedCount: 0,
      hasChanges: currentText !== proposedText,
    };
  }

  // Standard LCS dynamic programming table
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0)
  );

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      lines.push({
        type: "unchanged",
        content: oldLines[i],
        oldLine: i + 1,
        newLine: j + 1,
      });
      unchangedCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: "removed",
        content: oldLines[i],
        oldLine: i + 1,
      });
      removedCount++;
      i++;
    } else {
      lines.push({
        type: "added",
        content: newLines[j],
        newLine: j + 1,
      });
      addedCount++;
      j++;
    }
  }

  while (i < n) {
    lines.push({ type: "removed", content: oldLines[i], oldLine: i + 1 });
    removedCount++;
    i++;
  }
  while (j < m) {
    lines.push({ type: "added", content: newLines[j], newLine: j + 1 });
    addedCount++;
    j++;
  }

  return {
    lines,
    addedCount,
    removedCount,
    unchangedCount,
    hasChanges: addedCount > 0 || removedCount > 0,
  };
}
