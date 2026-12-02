/**
 * Computes a line-by-line diff using Longest Common Subsequence (LCS).
 * Caps input lines to keep UI responsive on large snippets.
 */
export function computeLineDiff(beforeText, afterText, maxLines = 400) {
  const a = String(beforeText || '').replace(/\r\n/g, '\n').split('\n').slice(0, maxLines);
  const b = String(afterText || '').replace(/\r\n/g, '\n').split('\n').slice(0, maxLines);
  const m = a.length;
  const n = b.length;

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const hunks = [];
  let i = 0;
  let j = 0;
  let oldLine = 1;
  let newLine = 1;
  let added = 0;
  let removed = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      hunks.push({ type: 'same', line: a[i], oldLine: oldLine++, newLine: newLine++ });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      hunks.push({ type: 'remove', line: a[i], oldLine: oldLine++, newLine: null });
      removed++;
      i++;
    } else {
      hunks.push({ type: 'add', line: b[j], oldLine: null, newLine: newLine++ });
      added++;
      j++;
    }
  }
  while (i < m) {
    hunks.push({ type: 'remove', line: a[i++], oldLine: oldLine++, newLine: null });
    removed++;
  }
  while (j < n) {
    hunks.push({ type: 'add', line: b[j++], oldLine: null, newLine: newLine++ });
    added++;
  }

  return { hunks, added, removed };
}
