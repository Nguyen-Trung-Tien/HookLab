export type DiffLineKind = 'equal' | 'added' | 'removed';

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
  leftLineNumber: number | null;
  rightLineNumber: number | null;
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
}

const MAX_LCS_CELLS = 250_000;

/**
 * Computes a line-by-line diff using LCS (with a linear fallback for very large payloads).
 */
export function computeLineDiff(leftText: string, rightText: string): DiffResult {
  const leftLines = leftText.length === 0 ? [] : leftText.split('\n');
  const rightLines = rightText.length === 0 ? [] : rightText.split('\n');

  const n = leftLines.length;
  const m = rightLines.length;

  if (n * m > MAX_LCS_CELLS) {
    return computeLinearFallback(leftLines, rightLines);
  }

  // Build DP table (n+1) x (m+1)
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j -= 1) {
      if (leftLines[i] === rightLines[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        const down = nextRow[j] ?? 0;
        const right = row[j + 1] ?? 0;
        row[j] = down >= right ? down : right;
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let leftLine = 1;
  let rightLine = 1;
  let added = 0;
  let removed = 0;

  while (i < n && j < m) {
    if (leftLines[i] === rightLines[j]) {
      lines.push({
        kind: 'equal',
        text: leftLines[i]!,
        leftLineNumber: leftLine,
        rightLineNumber: rightLine,
      });
      i += 1;
      j += 1;
      leftLine += 1;
      rightLine += 1;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      lines.push({
        kind: 'removed',
        text: leftLines[i]!,
        leftLineNumber: leftLine,
        rightLineNumber: null,
      });
      i += 1;
      leftLine += 1;
      removed += 1;
    } else {
      lines.push({
        kind: 'added',
        text: rightLines[j]!,
        leftLineNumber: null,
        rightLineNumber: rightLine,
      });
      j += 1;
      rightLine += 1;
      added += 1;
    }
  }

  while (i < n) {
    lines.push({
      kind: 'removed',
      text: leftLines[i]!,
      leftLineNumber: leftLine,
      rightLineNumber: null,
    });
    i += 1;
    leftLine += 1;
    removed += 1;
  }

  while (j < m) {
    lines.push({
      kind: 'added',
      text: rightLines[j]!,
      leftLineNumber: null,
      rightLineNumber: rightLine,
    });
    j += 1;
    rightLine += 1;
    added += 1;
  }

  return { lines, added, removed };
}

function computeLinearFallback(leftLines: string[], rightLines: string[]): DiffResult {
  const maxLen = Math.max(leftLines.length, rightLines.length);
  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;

  for (let idx = 0; idx < maxLen; idx += 1) {
    const left = leftLines[idx];
    const right = rightLines[idx];

    if (left !== undefined && right !== undefined && left === right) {
      lines.push({
        kind: 'equal',
        text: left,
        leftLineNumber: idx + 1,
        rightLineNumber: idx + 1,
      });
    } else {
      if (left !== undefined) {
        lines.push({
          kind: 'removed',
          text: left,
          leftLineNumber: idx + 1,
          rightLineNumber: null,
        });
        removed += 1;
      }
      if (right !== undefined) {
        lines.push({
          kind: 'added',
          text: right,
          leftLineNumber: null,
          rightLineNumber: idx + 1,
        });
        added += 1;
      }
    }
  }

  return { lines, added, removed };
}
