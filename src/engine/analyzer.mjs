const FENCE_RE = /```([^\s`\n]*)\n([\s\S]*?)```/g;

export function extractCodeBlocks(content) {
  if (typeof content !== 'string') return [];
  const blocks = [];
  for (const match of content.matchAll(FENCE_RE)) {
    blocks.push({
      language: (match[1] || '').toLowerCase(),
      code: match[2],
    });
  }
  return blocks;
}

export function detectLanguage(code) {
  if (!code || typeof code !== 'string') return '';
  const sample = code.slice(0, 4000);
  if (/\busing\s+System\b|\bnamespace\s+\w+|\bpublic\s+(?:async\s+)?(?:Task|class|interface)\b/.test(sample)) return 'csharp';
  if (/\bdef\s+\w+\s*\([^)]*\)\s*:|\bimport\s+\w+|\bfrom\s+\w+\s+import\b|elif\s+.*:/.test(sample)) return 'python';
  if (/interface\s+\w+\s*\{|type\s+\w+\s*=|:\s*(?:string|number|boolean|Promise<)/.test(sample)) {
    return /<\w+[\s>]/.test(sample) && /\buse(?:State|Effect|Ref|Memo)\b/.test(sample) ? 'tsx' : 'typescript';
  }
  if (/\buse(?:State|Effect|Ref|Memo|Callback)\b|<[A-Z]\w*[\s/>]/.test(sample)) return 'jsx';
  if (/\b(?:const|let|var|function|async|await|export|import)\b|=>/.test(sample)) return 'javascript';
  if (/\bSELECT\b[\s\S]*?\bFROM\b|\bINSERT\s+INTO\b|\bUPDATE\s+\w+\s+SET\b/i.test(sample)) return 'sql';
  if (/\bfunc\s+\w+\s*\(|\bpackage\s+main\b|:=\s*/.test(sample)) return 'go';
  if (/\bfn\s+\w+\s*\(|\blet\s+mut\b|\bimpl\b/.test(sample)) return 'rust';
  if (/\bpublic\s+static\s+void\s+main\b|\bSystem\.out\.println\b/.test(sample)) return 'java';
  return '';
}

function estimateNestingDepth(lines) {
  let depth = 0;
  let maxDepth = 0;
  for (const line of lines) {
    const opens = (line.match(/[{([]/g) || []).length;
    const closes = (line.match(/[})\]]/g) || []).length;
    depth = Math.max(0, depth + opens - closes);
    if (depth > maxDepth) maxDepth = depth;
  }
  // Also account for Python indentation when braces are minimal
  if (maxDepth <= 1) {
    let maxIndent = 0;
    for (const line of lines) {
      if (!line.trim()) continue;
      const spaces = line.match(/^(\s*)/)[1].replace(/\t/g, '    ').length;
      const level = Math.floor(spaces / 4);
      if (level > maxIndent) maxIndent = level;
    }
    maxDepth = Math.max(maxDepth, maxIndent);
  }
  return maxDepth;
}

function findLongFunctions(lines) {
  const results = [];
  const fnStartRe = /^\s*(?:export\s+)?(?:async\s+)?(?:function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|def\s+(\w+)\s*\(|(?:public|private|protected|internal)\s+(?:static\s+)?(?:async\s+)?[\w<>[\]]+\s+(\w+)\s*\()/;
  let current = null;
  let braceBalance = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!current) {
      const m = fnStartRe.exec(line);
      if (m) {
        const name = m[1] || m[2] || m[3] || m[4] || 'anonymous';
        current = { name, startLine: i + 1 };
        braceBalance = (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
      }
    } else {
      braceBalance += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
      if (braceBalance <= 0 && i > current.startLine) {
        const length = i - current.startLine + 1;
        if (length >= 35) results.push(`${current.name} (${length} lines, L${current.startLine})`);
        current = null;
      }
    }
  }
  return results.slice(0, 5);
}

const SIGNAL_RULES = [
  { re: /\beval\s*\(|new\s+Function\s*\(/, msg: 'Dynamic eval/Function: inspect code injection risk.' },
  { re: /\.innerHTML\s*=|dangerouslySetInnerHTML/, msg: 'Raw HTML sink: verify sanitization or use textContent.' },
  { re: /(?:SELECT|INSERT|UPDATE|DELETE)\b[^;\n]*(?:\+\s*\w+|\$\{)/i, msg: 'Possible SQL string concatenation/interpolation: use parameterized queries.' },
  { re: /\bSELECT\s+\*\s+FROM\b/i, msg: 'SELECT * query: project only required columns.' },
  { re: /\bchild_process\b|\bshell\s*=\s*True\b|\bos\.system\s*\(/, msg: 'Shell execution call: validate/avoid untrusted arguments.' },
  { re: /\.Result\b|\.Wait\(\)/, msg: 'Potential blocking async call (.Result/.Wait).' },
  { re: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/, msg: 'Empty catch block may swallow errors silently.' },
  { re: /^\s*except\s*:\s*$/m, msg: 'Bare except clause in Python catches SystemExit/KeyboardInterrupt.' },
  { re: /\bdef\s+\w+\s*\([^)]*=\s*(?:\[\]|\{\})/, msg: 'Mutable default argument in Python function definition.' },
  { re: /\bvar\s+\w+/, msg: 'Legacy var declaration: prefer const or let for block scoping.' },
  { re: /(?:^|[^=!])={2}(?!=)|!={1}(?!=)/, msg: 'Loose equality (== or !=) in JS-like code: check strict ===/!==.' },
  { re: /\bconsole\.(?:log|debug)\s*\(|\bDebug\.WriteLine\s*\(/, msg: 'Debug logging left in code.' },
  { re: /\bTODO\b|\bFIXME\b|\bHACK\b/, msg: 'Unresolved TODO/FIXME/HACK marker found.' },
  { re: /for\s*\([^)]*\)[^{]*\{[\s\S]{0,400}for\s*\([^)]*\)/, msg: 'Nested loop detected: verify O(n^2) complexity on large inputs.' },
];

export function analyzeCode(content) {
  const blocks = extractCodeBlocks(content);
  const fencedLangs = blocks.map(b => b.language).filter(Boolean);
  const codeSurface = blocks.length ? blocks.map(b => b.code).join('\n') : content;
  const inferredLang = !fencedLangs.length ? detectLanguage(content) : '';
  const languages = [...new Set([...fencedLangs, ...(inferredLang ? [inferredLang] : [])])].slice(0, 10);

  const lines = content.split('\n');
  const codeLines = codeSurface.split('\n');
  const nonEmptyLines = codeLines.filter(l => l.trim().length > 0).length;
  const maxNesting = estimateNestingDepth(codeLines);
  const longFunctions = findLongFunctions(codeLines);

  const signals = [];
  for (const rule of SIGNAL_RULES) {
    if (rule.re.test(codeSurface)) signals.push(rule.msg);
  }
  if (maxNesting >= 5) {
    signals.push(`Deep nesting (${maxNesting} levels): consider early returns or helper extraction.`);
  }
  if (longFunctions.length) {
    signals.push(`Long function(s): ${longFunctions.join(', ')}.`);
  }

  return {
    languages,
    lines: lines.length,
    nonEmptyLines,
    maxNesting,
    codeBlockCount: blocks.length,
    longFunctions,
    signals,
  };
}
