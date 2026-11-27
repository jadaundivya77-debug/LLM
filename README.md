# CodeScope – AI-Powered Repository Analysis Platform (MVP)

CodeScope is a production-minded static code analysis and function call graph platform designed as real-world scaffolding for Python security analysis and vulnerability detection.

> **Strict Scope Notice:** Implements strictly Stages 1 through 3:
> 1. Real GitHub Repository Ingestion (shallow clone depth 1, command injection prevention, resource limiting)
> 2. Static Code Analysis using Python AST (functions, methods, classes, imports, parameters, source snippets, graceful syntax error handling)
> 3. Function Selection & Call Graph Generation (NetworkX DiGraph representation, same-file and cross-file resolution, transparent unresolved calls tracking)
>
> **No Fake Data Guarantee:** Built with zero dummy data, zero simulated statistics, and zero fabricated edges. All metrics, file trees, and graph nodes originate directly from real repository Git metadata and Python AST parsing.

---

## Architecture & Technology Stack

### Backend
- **Python 3.11+ / 3.14+**
- **FastAPI**: Asynchronous high-performance REST API
- **Uvicorn**: ASGI web server
- **Python `ast`**: Safe AST parsing and node traversal without code execution
- **NetworkX**: Directed graph representation, in/out-degree calculation, entry-point and leaf function identification, and transitive reachability analysis
- **Pydantic v2**: Strict input validation and structured API responses
- **Subprocess Git Client**: Secure parameter lists (`shell=False`) preventing command injection

### Frontend
- **React 18 + TypeScript**
- **Vite**: Ultra-fast build tool and dev server
- **Tailwind CSS**: Modern Apple-style minimalistic developer aesthetic (off-white, subtle borders, soft shadows, pure typography)
- **@xyflow/react**: Modern interactive React Flow canvas with custom function nodes, mini-map, and controls
- **Lucide React**: Clean developer iconography

---

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI application entry & middleware
│   │   ├── core/
│   │   │   ├── config.py               # Workspace paths, resource limits, CORS
│   │   │   └── security.py             # GitHub URL validation, traversal prevention
│   │   ├── models/
│   │   │   └── schemas.py              # Pydantic schemas for AST, files, call graph
│   │   ├── services/
│   │   │   ├── github_service.py       # Safe shallow cloning & Git metadata extraction
│   │   │   ├── ast_analyzer.py         # Static code analysis with python ast module
│   │   │   ├── call_graph_builder.py   # Caller-callee extraction & NetworkX DiGraph
│   │   │   ├── function_selector.py    # Direct/transitive callers, callees, degrees
│   │   │   └── analysis_manager.py     # Multi-stage asynchronous pipeline coordinator
│   │   ├── api/
│   │   │   └── routes/
│   │   │       ├── repository.py       # Submission, progress polling, file content
│   │   │       ├── analysis.py         # Full AST metadata endpoint
│   │   │       ├── functions.py        # Extracted functions & function detail
│   │   │       └── callgraph.py        # Call graph nodes, edges & unresolved calls
│   │   └── utils/
│   │       └── file_filter.py          # Recursive .py discovery & directory filtering
│   ├── tests/
│   │   ├── test_security.py            # URL validation & path safety tests
│   │   ├── test_ast_analyzer.py        # AST parsing & syntax error handling tests
│   │   ├── test_call_graph.py          # Call resolution, recursive & NetworkX tests
│   │   ├── test_api.py                 # FastAPI endpoints & 404 tests
│   │   └── test_e2e_real_repo.py       # Real public GitHub repo end-to-end test
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Sidebar.tsx             # CodeScope navigation & active repo badge
│   │   │   ├── Header.tsx              # Minimalist header with live status
│   │   │   ├── StatusBadge.tsx         # Clean completion/progress badges
│   │   │   ├── CodeViewer.tsx          # Real source code viewer with line numbers
│   │   │   └── FunctionDetailModal.tsx # Inspection drawer with callers/callees/source
│   │   ├── pages/
│   │   │   ├── OverviewPage.tsx        # Pipeline architecture & sample repository test launcher
│   │   │   ├── RepositoryAnalysisPage.tsx # Submission, live progress, 6 stats, file tree
│   │   │   ├── AstExplorerPage.tsx     # Functions, classes, imports, syntax failure explorer
│   │   │   ├── CallGraphPage.tsx       # Interactive React Flow call graph & limitations
│   │   │   └── HistoryPage.tsx         # Session history & workspace purging
│   │   ├── services/
│   │   │   └── api.ts                  # REST API client
│   │   ├── types/
│   │   │   └── index.ts                # TypeScript interfaces matching backend models
│   │   ├── App.tsx                     # Main layout & real-time polling controller
│   │   ├── main.tsx                    # React DOM entry
│   │   └── index.css                   # Tailwind styles & theme variables
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
├── pytest.ini                          # Pytest configuration
└── README.md
```

---

## Installation & Running

### 1. Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- Git installed on PATH

### 2. Backend Setup
```bash
# Navigate to project root
cd /path/to/LLM

# Install backend dependencies
pip install -r backend/requirements.txt

# Run backend test suite (includes live E2E real repo test)
python -m pytest -v

# Start FastAPI backend server
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir backend --reload
```

### 3. Frontend Setup
```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

Open **http://127.0.0.1:5173** in your browser.

---

## Verified End-to-End Test Results

All automated tests passed:
```
backend/tests/test_api.py::test_health_check PASSED
backend/tests/test_api.py::test_invalid_repo_rejection PASSED
backend/tests/test_api.py::test_nonexistent_analysis_404 PASSED
backend/tests/test_ast_analyzer.py::test_ast_file_analysis_functions_and_classes PASSED
backend/tests/test_ast_analyzer.py::test_ast_syntax_error_handling PASSED
backend/tests/test_call_graph.py::test_call_graph_resolution_and_networkx PASSED
backend/tests/test_e2e_real_repo.py::test_real_repo_end_to_end_analysis PASSED
backend/tests/test_security.py::test_valid_github_urls PASSED
backend/tests/test_security.py::test_invalid_github_urls PASSED
backend/tests/test_security.py::test_safe_relative_path PASSED
======================= 10 passed, 2 warnings in 4.32s ========================
```

---

## Implemented Features

1. **Stage 1 – Repository Ingestion**:
   - Strict GitHub repository URL validation (`https://github.com/{owner}/{repo}`).
   - Rejection of command injection, credentials in URLs, SSRF, traversal attempts, and unsupported hosts.
   - Shallow cloning with `--depth 1 --single-branch` in isolated temporary workspace directories.
   - Absolute prevention of source code execution.
   - Recursive discovery of genuine `.py` files while filtering virtual environments, caches, git meta, and node_modules.
   - Real-time progress updates (`cloning` -> `discovering` -> `analyzing_ast` -> `building_callgraph` -> `completed`).

2. **Stage 2 – Static Code Analysis**:
   - AST node extraction using Python's native `ast` module.
   - Functions and methods extraction with qualified names (`ClassName.method`, nested functions).
   - Signatures, parameters, default values, return annotations, decorators, and line numbers.
   - Classes extraction with base classes, methods, and docstrings.
   - Import extraction (`import x.y as z`, `from a.b import c`).
   - Graceful syntax error handling: isolated per-file failures without crashing the pipeline.
   - Real source code snippets sliced from source files.

3. **Stage 3 – Function Selection & Call Graph**:
   - Extraction of calls from AST `Call` nodes.
   - Same-file function resolution, class method resolution (`self.method()`), and cross-file resolution based on imports and symbol table.
   - NetworkX `DiGraph` construction.
   - Entry point identification (`in_degree == 0`) and leaf functions (`out_degree == 0`).
   - Transitive reachable ancestors and descendants.
   - Interactive React Flow canvas with custom nodes, mini-map, filtering by file, and search.
   - Transparent resolution limitations: explicit breakdown of unresolved calls (builtins, external packages, dynamic attributes) with zero fabricated relationships.
   - Heuristic security indicators: pattern matches for sensitive operations clearly labeled as heuristic indicators, never fake vulnerabilities.

---

## Known Limitations (MVP Stage)

1. **Dynamic Attribute Calls**: Calls on arbitrary object instances (`obj.method()`) cannot be statically resolved without interprocedural type inference; these are transparently categorized as `dynamic_attribute` in the unresolved calls table.
2. **Dynamic Imports & `__all__`**: Dynamic runtime imports (`importlib.import_module`, `__import__`) or wildcards (`from module import *`) are tracked as unresolved symbols.
3. **Third-Party / C-Extensions**: Calls into compiled C-extensions or external third-party libraries (e.g. `numpy`, `torch`, `cryptography`) are marked as `external_library`.
