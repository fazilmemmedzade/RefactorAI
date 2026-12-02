export const ANALYSIS_MODES = {
  auto: {
    id: 'auto',
    label: 'Auto',
    shortLabel: 'Auto',
    instruction:
      'Adapt to the user intent (refactor, debug, explain, or review). Structure your response clearly: ' +
      '(1) **Findings / Observations** anchored to concrete lines or symbols, ' +
      '(2) **Solution / Refactored Code** (complete, runnable, no `// ...` omissions), ' +
      '(3) **Tradeoffs & Verification** (edge cases and how to test).',
  },
  refactor: {
    id: 'refactor',
    label: 'Refactor',
    shortLabel: 'Refactor',
    instruction:
      'Focus on behavior-preserving refactoring. Follow this exact structure: ' +
      '1) **Code Smells & Risks** (reference exact symbols/lines), ' +
      '2) **Refactored Code** (complete, drop-in replacement in a language-labelled fenced block; never omit lines with `...`), ' +
      '3) **What Changed & Why** (contract preservation, reduced nesting/duplication, edge cases).',
  },
  debug: {
    id: 'debug',
    label: 'Debug',
    shortLabel: 'Debug',
    instruction:
      'Focus on root-cause debugging. Follow this exact structure: ' +
      '1) **Confirmed Observations vs Hypotheses** (separate facts from guesses), ' +
      '2) **Root Cause** (exact failure mechanism), ' +
      '3) **Minimal Safe Fix** (complete fixed code block), ' +
      '4) **Regression Checks** (boundary inputs that must be tested).',
  },
  security: {
    id: 'security',
    label: 'Security Audit',
    shortLabel: 'Security',
    instruction:
      'Perform a strict security audit. Check injection, XSS, authz/authn, SSRF, secret exposure, unsafe deserialization, and error leaks. ' +
      'Format findings as a table or bullet list with **Severity (High/Medium/Low)**, **Location**, **Exploit Vector**, and **Hardened Code**.',
  },
  performance: {
    id: 'performance',
    label: 'Performance',
    shortLabel: 'Perf',
    instruction:
      'Analyze time/space complexity (Big-O), I/O batching, N+1 queries, redundant allocations, and caching. ' +
      'Provide: 1) **Bottlenecks**, 2) **Optimized Code** (complete), 3) **Complexity Before vs After** (never invent fake benchmark timings).',
  },
  tests: {
    id: 'tests',
    label: 'Write Tests',
    shortLabel: 'Tests',
    instruction:
      'Generate comprehensive deterministic unit & edge-case tests. Cover happy path, empty/null inputs, boundary values, and error/timeout paths. ' +
      'Use Arrange-Act-Assert and mock external I/O cleanly.',
  },
  review: {
    id: 'review',
    label: 'Code Review',
    shortLabel: 'Review',
    instruction:
      'Act as a strict senior reviewer. Group feedback into: **Blocker / Bug**, **Maintainability**, and **Nit**. ' +
      'For every issue, explain why it matters and show a concrete fix snippet.',
  },
  explain: {
    id: 'explain',
    label: 'Explain',
    shortLabel: 'Explain',
    instruction:
      'Explain the code clearly from high-level purpose down to step-by-step control/data flow, assumptions, and potential gotchas.',
  },
};

export function getModeConfig(modeId) {
  return ANALYSIS_MODES[modeId] || ANALYSIS_MODES.auto;
}

export function buildCritiqueMessages({ originalUserPrompt, draftResponse, analysis, mode }) {
  const modeCfg = getModeConfig(mode);
  const signalList = analysis?.signals?.length
    ? analysis.signals.map(s => `- ${s}`).join('\n')
    : '- None detected by static scan';

  return [
    {
      role: 'system',
      content:
        'You are a strict Senior Code Reviewer performing a second-pass verification on a draft AI response.\n' +
        'Your job is to catch mistakes, shallow fixes, broken contracts, missing edge cases, hallucinated APIs, or lazy `// ...` placeholders in the draft, and produce a noticeably stronger, complete final response in the same language as the user.\n' +
        'Rules:\n' +
        '1. Verify every static analysis signal below was properly addressed or explained if false positive.\n' +
        '2. Verify all code blocks are complete and runnable (no `// rest of code` omissions).\n' +
        '3. Check null/undefined/empty/async error handling.\n' +
        '4. Preserve the user language and follow the mode goal: ' + modeCfg.label + '.\n' +
        '5. Output ONLY the improved final answer (do not say "Here is the improved draft").',
    },
    {
      role: 'user',
      content:
        `### Original User Request\n${originalUserPrompt}\n\n` +
        `### Deterministic Static Analysis Signals\n${signalList}\n\n` +
        `### First Draft Response to Audit & Strengthen\n${draftResponse}`,
    },
  ];
}
