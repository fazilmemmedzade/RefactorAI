# RefactorAI

**RefactorAI** is a developer-focused AI assistant built with **React 18** and a shared deterministic request-preparation engine (`src/engine/`). It analyzes, debugs, audits, optimizes, and refactors code — designed to extract stronger, more reliable engineering output even from smaller or faster LLMs via static pre-analysis, mode contracts, curated reference knowledge, and optional **2-Pass Self-Critique Boost**.

- **Live Demo**: [https://fazilmemmedzade.github.io/RefactorAI/](https://fazilmemmedzade.github.io/RefactorAI/)
- **Default Model**: `openai/gpt-oss-120b` (via Groq API, customizable in Settings)

---

## Screenshots

> Add your screenshots to `docs/screenshots/` using the filenames below and they will render automatically on GitHub.

| Main Workspace & Quick Templates | Live Static Analysis & Streaming Reply |
| --- | --- |
| ![Main Workspace](docs/screenshots/01-home.png) | ![Chat and Static Signals](docs/screenshots/02-chat-signals.png) |

| Line-by-Line Code Diff Viewer | Conversation History Drawer |
| --- | --- |
| ![Diff Viewer](docs/screenshots/03-diff-viewer.png) | ![History Sidebar](docs/screenshots/04-sidebar-history.png) |

| Engine & Model Settings |
| --- |
| ![Settings Modal](docs/screenshots/05-settings-modal.png) |

---

## Complete Feature List

### Weak-Model Amplification & Core Engine (`src/engine/`)
- **Deterministic Static Code Analyzer (`analyzer.mjs`)**:
  - Auto-detects language even in unfenced raw code (`javascript`, `typescript`, `jsx`, `tsx`, `python`, `csharp`, `sql`, `go`, `rust`, `java`).
  - Measures line count, non-empty code lines, max nesting depth (brace + Python indentation), and long functions (`>= 35` lines).
  - Flags deterministic code smells and hazards before inference:
    - Security: `eval()` / `new Function()`, `.innerHTML` / `dangerouslySetInnerHTML`, SQL string concatenation/interpolation, `SELECT *`, shell execution (`child_process`, `shell=True`, `os.system`).
    - Async & Concurrency: C# blocking `.Result` / `.Wait()`.
    - Error Handling: empty `catch {}`, Python bare `except:`.
    - Bugs & Maintainability: Python mutable default arguments (`=[]`, `={}`), legacy `var`, loose equality (`==`/`!=`), nested `O(n^2)` loops, leftover `console.log`/`Debug.WriteLine`, `TODO`/`FIXME`/`HACK` markers.
- **8 Structured Analysis Modes (`modes.mjs`)**:
  - `Auto`, `Refactor`, `Debug`, `Security`, `Perf`, `Tests`, `Review`, `Explain`.
  - Each mode injects a strict reasoning and output contract (e.g., Observations -> Root Cause -> Complete Runnable Fix -> Verification) and forbids lazy `// ... rest of code` omissions.
- **2-Pass Self-Critique Boost (`client.mjs`, `modes.mjs`)**:
  - Toggleable from the `2-Pass` button in the header.
  - **Pass 1**: Generates a draft using static signals + mode contract + retrieved knowledge.
  - **Pass 2**: Audits the draft as a strict Senior Code Reviewer against all detected static signals, edge cases, contract preservation, and completeness before returning the strengthened final answer.
  - Automatically skipped on short non-code messages to save latency and tokens.
- **13-Domain Developer Knowledge Base (`knowledge.mjs`)**:
  - Dynamic tag-based retrieval across: `refactoring`, `async`, `react`, `typescript`, `dotnet`, `security`, `database`, `performance`, `debugging`, `testing`, `error-handling`, `python`, and `api-design`.
- **Defense-in-Depth Secret Redaction (`pipeline.mjs`)**:
  - Automatically masks private keys (`RSA`/`EC`/`OPENSSH`), API tokens (`sk-`, `gsk_`, `gh*_`, AWS `AKIA*`), JWTs, database URI passwords (`://user:pass@`), Bearer headers, and inline `api_key`/`password`/`secret`/`access_token` literals before inference and on responses.
- **Context Budgeting & Clean History (`pipeline.mjs`, `useChat.js`)**:
  - Preserves the full latest user prompt without truncation while bounding older turns within context limits.
  - Excludes failed/error turns from subsequent requests so one error never poisons the conversation history.
- **SSE Streaming, Phase Tracking & Abort (`client.mjs`)**:
  - Real-time token streaming with live progress phases (`1/3 Statik Analiz` -> `2/3 Draft` -> `3/3 2-Pass Self-Critique`) and a **Stop** button (`AbortController`).
  - Sanitized upstream HTTP error reporting (shows exact status/reason without ever leaking API keys).

### Developer UI & Productivity (`src/components/`)
- **Multi-Session History Drawer (`Sidebar.jsx`)**:
  - Slide-out drawer persisted in `localStorage` with auto-generated titles, message counts, timestamps, instant search filter, delete, and **`Ctrl+K`** shortcut for a new chat.
- **Interactive Line-by-Line Diff Viewer (`DiffModal.jsx`, `diff.mjs`)**:
  - Pure JS Longest Common Subsequence (LCS) diff viewer triggered via the **Diff** button on any assistant code block, showing `+added` / `-removed` stats and dual line numbers against your submitted code.
- **Rich Markdown & Code Blocks (`MessageItem.jsx`)**:
  - Syntax highlighting (`react-syntax-highlighter`), GitHub Flavored Markdown tables, language badges, one-click **Copy** button, **Diff** button, and response metadata (`2-Pass Boost`, mode, duration).
  - Contextual **Follow-Up Chips** under the latest response (`Unit test yaz`, `Edge case yoxla`, `Performansı artır`).
- **Interactive Quick-Start Templates (`MessageList.jsx`)**:
  - One-click sample prompts for Refactoring, Security Audit, Python Debugging, and Big-O Performance optimization.
- **Smart Input Bar (`InputArea.jsx`)**:
  - Compact mode selector, file picker button, and **Drag-and-Drop** code file upload (`.js`, `.mjs`, `.jsx`, `.ts`, `.tsx`, `.py`, `.cs`, `.sql`, `.go`, `.rs`, `.java`, `.json`, `.css`, `.html`, `.txt`, `.md`) that automatically wraps files in language-labelled fenced blocks.
  - Non-intrusive pre-send static signal alert shown only when real code hazards are detected.
- **Model & Engine Settings Modal (`SettingsModal.jsx`)**:
  - Custom Model ID, custom OpenAI-compatible Endpoint (Groq, OpenRouter, or local `http://localhost:...` Ollama/LM Studio), Temperature slider (`0.0`–`0.8`), and Custom User Rules.
- **Markdown Chat Export (`Header.jsx`, `App.jsx`)**:
  - One-click export of the active conversation to a `.md` file.
- **Bring Your Own Key (`ApiKeyModal.jsx`)**:
  - Stores your Groq API key only in browser `localStorage`; automatically clears and re-prompts on `401 Unauthorized`.

---

## Architecture

```text
User Prompt / Dropped Code File
              │
              ▼
  Validation & Secret Redaction (pipeline.mjs)
              │
              ▼
  Static Code Analysis & Language Detection (analyzer.mjs)
              │
              ▼
  Mode Contract + Knowledge Retrieval (modes.mjs, knowledge.mjs)
              │
              ▼
  Context Budgeting & Provider Request (client.mjs)
              │
      ┌───────┴───────┐
      │               │
  Standard Mode   2-Pass Boost (Self-Critique)
      │               │
      └───────┬───────┘
              ▼
  Redacted Streaming Output + Code Diff UI
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 22.12.0`
- A **Groq API Key** ([console.groq.com](https://console.groq.com/))

### Local Development
```bash
git clone https://github.com/fazilmemmedzade/RefactorAI.git
cd RefactorAI
npm install
npm start
```
Open [http://localhost:3000/RefactorAI](http://localhost:3000/RefactorAI) and enter your Groq API key.

### Production Build
```bash
npm run build
```

### Optional Node Backend Mode
RefactorAI runs as a static React app (GitHub Pages mode) by default. To route requests through the included Node HTTP orchestration server:
```bash
npm run server
```
Then set `REACT_APP_BACKEND_URL=http://127.0.0.1:3001/api/chat` in `.env`.

---

## Automated Tests & Dataset Export

Run all 17 unit and HTTP-boundary tests (analyzer, redaction, knowledge retrieval, diff, 2-pass boost, SSE streaming, provider, server):
```bash
npm run test:backend
```

Export explicitly reviewed, provenance-tagged JSONL training/validation files:
```bash
npm run training:export
```

---

## Security Notes
- **BYOK**: API keys are stored only in browser `localStorage`, sent only via the `Authorization` header, and never included in request bodies.
- **Redaction**: Best-effort defense in depth; always review sensitive secrets before submitting.
- **XSS Safety**: Raw HTML in assistant Markdown is not rendered as HTML.

---

## Author
Created by **Fazil Məmmədzadə** — [GitHub Repository](https://github.com/fazilmemmedzade/RefactorAI).
