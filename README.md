# RefactorAI

**RefactorAI** is a developer-focused AI assistant built with **React 18** and a shared deterministic request-preparation engine (`src/engine/`). It is designed to analyze, debug, audit, optimize, and refactor code — including getting stronger, more structured output from smaller/faster models through pre-inference static analysis, mode contracts, curated engineering knowledge, and optional **2-Pass Self-Critique Boost**.

Live demo: [https://fazilmemmedzade.github.io/RefactorAI/](https://fazilmemmedzade.github.io/RefactorAI/)

---

## Key Features

### 1. Deterministic Pre-Inference Engine (`src/engine/`)
Before any prompt reaches the model, RefactorAI runs a local preparation pipeline:
- **Static Code Analyzer (`analyzer.mjs`)**: Automatically detects languages (even in unfenced code: JavaScript, TypeScript, JSX/TSX, Python, C#, SQL, Go, Rust, Java), calculates line count, nesting depth, and long functions (`>= 35` lines), and flags deterministic signals such as `eval`/`new Function`, raw HTML sinks (`innerHTML`, `dangerouslySetInnerHTML`), SQL string concatenation, `SELECT *`, `.Result`/`.Wait()`, empty `catch`, Python bare `except:` and mutable default arguments, legacy `var`, loose equality, and nested loops.
- **8 Analysis Modes (`modes.mjs`)**: `Auto`, `Refactor`, `Debug`, `Security`, `Perf`, `Tests`, `Review`, and `Explain` — each injecting a structured output contract that prevents incomplete `// ...` code omissions.
- **2-Pass Self-Critique Boost (`client.mjs`, `modes.mjs`)**: Optional second pass (toggleable via `2-Pass` in the header) that audits the model's first draft against the detected static signals, edge cases, and contract preservation before returning the final response.
- **Expanded Knowledge Base (`knowledge.mjs`)**: 13 curated developer reference domains (`refactoring`, `async`, `react`, `typescript`, `dotnet`, `security`, `database`, `performance`, `debugging`, `testing`, `error-handling`, `python`, `api-design`) retrieved dynamically per request.
- **Defense-in-Depth Redaction (`pipeline.mjs`)**: Masks private keys, API tokens (`sk-`, `gsk_`, `gh*_`, AWS `AKIA*`), JWTs, database URI passwords, Bearer tokens, and common secret assignments before inference and on output.
- **SSE Streaming & Abort (`client.mjs`)**: Live token streaming with phase indicators (`analyzing` -> `drafting` -> `critiquing`) and a Stop button.

### 2. Streamlined Developer UI (`src/components/`)
- **History Drawer (`Sidebar.jsx`)**: Multi-session conversation history persisted in `localStorage`, search filter, delete, and `Ctrl+K` shortcut for a new chat.
- **Interactive Code Diff Viewer (`DiffModal.jsx`, `diff.mjs`)**: Line-by-line LCS diff comparing your submitted code against the refactored output directly from any code block.
- **Code Block Actions (`MessageItem.jsx`)**: Syntax highlighting, one-click Copy, Diff comparison, and contextual follow-up chips (`Unit test yaz`, `Edge case yoxla`, `Performansı artır`).
- **File Upload & Drag-and-Drop (`InputArea.jsx`)**: Drop or attach source files (`.js`, `.ts`, `.jsx`, `.tsx`, `.py`, `.cs`, `.sql`, `.go`, `.rs`, `.java`, etc.) directly into the chat input as language-labelled fenced blocks.
- **Engine Settings & Export (`SettingsModal.jsx`, `Header.jsx`)**: Configure custom model ID, OpenAI-compatible API endpoint (Groq, OpenRouter, or local Ollama/LM Studio), temperature, custom user rules, and export conversations as `.md`.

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
- A **Groq API Key** (free tier available at [console.groq.com](https://console.groq.com/))

### Local Development
```bash
git clone https://github.com/fazilmemmedzade/RefactorAI.git
cd RefactorAI
npm install
npm start
```
Open [http://localhost:3000/RefactorAI](http://localhost:3000/RefactorAI) and enter your Groq API key in the modal. The key is stored only in browser `localStorage` and can be changed or cleared anytime from the key menu in the header.

### Production Build
```bash
npm run build
```

### Optional Node Backend Mode
RefactorAI runs fully in static **GitHub Pages mode** by default. If you want requests routed through the included Node HTTP orchestration server:
```bash
npm run server
```
Set `REACT_APP_BACKEND_URL=http://127.0.0.1:3001/api/chat` in `.env` before building or starting the frontend.

---

## Automated Tests

Run the full engine, redaction, diff, streaming, 2-pass boost, and HTTP boundary test suite:
```bash
npm run test:backend
```

### Reviewed Training Data Export
An offline utility (`server/training.mjs`) can export explicitly reviewed, provenance-tagged JSONL datasets:
```bash
npm run training:export
```

---

## Security Notes
- Bring Your Own Key (BYOK): API keys are never bundled in the repository and never sent in request bodies.
- Secret redaction is best-effort defense in depth; always review sensitive data before submitting.
- Assistant Markdown never renders raw HTML.

---

## License & Author
Created by **Fazil Məmmədzadə** — [GitHub Repository](https://github.com/fazilmemmedzade/RefactorAI).
