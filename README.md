# Reciprocal Equation Solver and Mathematical Analysis System (Equatrix)

A full-stack academic mathematics web application that analyzes polynomial equations, rigorously classifies **reciprocal (Type I)** and **anti-reciprocal (Type II)** equations, performs valid **reciprocal substitutions** (`y = x + 1/x`), solves equations symbolically and numerically, verifies every calculated root, models rational/reciprocal expressions into polynomial form, and visualizes real and complex roots interactively.

---

## Features

- **Dashboard**: Session-accurate statistics (zero fabricated numbers), quick equation launcher, curated example equations, recent session history, and an overview of reciprocal equations.
- **Equation Solver**: Clean equation input supporting positive/negative, rational, decimal, and `sqrt(...)` coefficients, missing terms, implicit multiplication (`2x^3`), non-zero RHS rearrangement, validation with clear error messages, quick symbol buttons, and full root verification table.
- **Equation Analysis**: Extracts descending coefficients, builds a pairwise symmetry comparison table (`aₖ` vs `aₙ₋ₖ`), verifies `P(x) = ±xⁿP(1/x)` symbolically, separates Type I reciprocal vs Type II anti-reciprocal vs non-reciprocal vs edge cases (zero polynomial, constant polynomial, zero constant term), checks reciprocal root pairing `(r, 1/r)`, and inspects reduced nonzero factors when `a₀ = 0`.
- **Step-by-Step Solution**: 10-stage structured derivation rendered with KaTeX (original equation → standard form → coefficient extraction → classification → method selection → transformation → simplification → solving transformed/polynomial equation → root recovery → final verified answer), with expand/collapse and print controls. Never claims a method that was not actually used by the backend.
- **Graph Visualization**: Interactive Plotly.js Cartesian graph with zoom, pan, grid lines, origin axes, user-adjustable `x` range, and **real root markers only**. Complex roots are displayed separately in a dedicated panel and interactive **Argand Diagram** (with the unit circle `|z| = 1`). Includes **Matplotlib PNG export** generated on the backend.
- **Equation Modelling**: Converts reciprocal and rational relationships (e.g., `x^2 + 1/x^2 - 3(x + 1/x) + 4 = 0`, `x + 1/x = 5/2`, `(x + 2)/(x - 1) + (x - 1)/(x + 2) = 5/2`) into standard polynomial form with 6 conversion steps, domain restriction tracking, extraneous root detection, and direct handoff to Analysis/Steps/Graph.
- **Learning Centre**: Concise academic notes covering polynomials, Type I reciprocal equations, Type II anti-reciprocal equations, coefficient symmetry & edge cases, reciprocal root theorem, `y = x + 1/x` power-sum table, and worked examples runnable live in the solver.
- **Light & Dark Theme**: Clean navy/indigo scientific design system with collapsible mobile sidebar and Help modal.

---

## Project Structure

```text
MATHS PROJECT/
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI entry point, CORS, error handlers
│   │   ├── routes/
│   │   │   ├── analysis.py             # GET /api/examples, POST /api/analyze
│   │   │   ├── solver.py               # POST /api/solve
│   │   │   ├── graph.py                # POST /api/graph, POST /api/graph/plot-image
│   │   │   └── modelling.py            # POST /api/model
│   │   ├── schemas/
│   │   │   └── equation_schema.py      # Pydantic request/response models
│   │   ├── services/
│   │   │   ├── parser_service.py       # Safe SymPy parsing & formatting
│   │   │   ├── reciprocal_service.py   # Strict reciprocal/anti-reciprocal analysis
│   │   │   ├── solver_service.py       # Reciprocal substitution, symbolic & numerical solver
│   │   │   ├── verification_service.py # Exact/numerical residual verification & (r, 1/r) pairing
│   │   │   ├── graph_service.py        # Curve sampling & Matplotlib PNG rendering
│   │   │   └── modelling_service.py    # Rational-to-polynomial conversion & domain checks
│   │   └── utils/
│   │       └── validators.py           # Input sanitization, allowlist & range validation
│   ├── tests/
│   │   └── test_math_and_api.py        # Pytest suite (36 unit & API tests)
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── context/
│       │   └── SessionContext.jsx      # Session history, stats, theme & API orchestration
│       ├── services/
│       │   └── api.js                  # Centralized Axios REST client
│       ├── components/
│       │   ├── Alert.jsx
│       │   ├── Badge.jsx
│       │   ├── EmptyState.jsx
│       │   ├── HelpModal.jsx
│       │   ├── Layout.jsx
│       │   ├── MathText.jsx            # KaTeX renderer
│       │   └── PlotlyChart.jsx         # Interactive Plotly wrapper
│       └── pages/
│           ├── Dashboard.jsx
│           ├── EquationSolver.jsx
│           ├── EquationAnalysis.jsx
│           ├── StepByStepSolution.jsx
│           ├── GraphVisualization.jsx
│           ├── EquationModelling.jsx
│           └── LearningCentre.jsx
└── README.md
```

---

## Prerequisites

- **Python** 3.11+ (tested on Python 3.11.9)
- **Node.js** 18+ and **npm**

---

## Setup Instructions

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

*(On macOS/Linux, activate with `source .venv/bin/activate`.)*

### 2. Frontend Setup

```powershell
cd frontend
npm install
```

---

## Running the Application

Start **both** servers in separate terminals:

### Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs are automatically available at:
`http://127.0.0.1:8000/docs`

### Terminal 2 — Vite React Frontend (`http://localhost:5173`)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

*(To point the frontend at a different backend URL in production, set `VITE_API_BASE_URL` and configure `CORS_ORIGINS` on the backend.)*

---

## API Endpoint Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check returning `{ "status": "ok" }`. |
| `GET` | `/api/examples` | Returns curated example input equations (all calculations run live when submitted). |
| `POST` | `/api/analyze` | Parses a polynomial and returns degree, coefficients, symmetry pairs, classification, properties, and substitution eligibility. |
| `POST` | `/api/solve` | Full analysis + factorization + 10-step derivation + verified real/complex roots + reciprocal pairing check. |
| `POST` | `/api/graph` | Returns sampled curve coordinates, real root markers, and separated complex root data for an auto or custom `[x_min, x_max]` range. |
| `POST` | `/api/graph/plot-image` | Renders a static PNG plot using **Matplotlib** and returns it base64-encoded. |
| `POST` | `/api/model` | Converts a reciprocal/rational relationship into polynomial form with conversion steps, excluded domain values, extraneous root checks, and optional full solution. |

### Example Request (`POST /api/solve`)

```json
{
  "equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"
}
```

### Example Error Response (`400 Bad Request`)

```json
{
  "error": "Invalid Equation",
  "detail": "Unsupported function 'sin'. Only algebraic polynomial expressions in x are supported.",
  "code": "VALIDATION_ERROR"
}
```

---

## Running Tests

### Backend Unit & API Integration Tests (pytest)

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v
```

Test coverage includes:
- Type I reciprocal (even/odd, real/complex/repeated roots, degrees 1–10, `sqrt` & decimal coefficients)
- Type II anti-reciprocal (even/odd, zero middle term, `±1` guaranteed roots)
- Non-reciprocal (including visually similar mixed-sign traps & missing terms)
- Zero constant term (`a₀ = 0`), constant polynomials (`5 = 0`), and zero polynomials (`0 = 0`)
- Numerical fallback for irreducible higher-degree polynomials (e.g., `x^5 - x - 1 = 0`)
- Input validation and security rejection (empty, syntax errors, unsupported symbols/functions, division by `x` in direct solver, oversized exponents, code-injection patterns)
- Equation modelling & extraneous root detection
- Graph data generation, range validation, and Matplotlib PNG export
- Root verification & clean JSON error handling without stack traces

### Frontend Production Build Check

```powershell
cd frontend
npm run build
```

---

## Mathematical Notes

- **Zero constant term (`a₀ = 0`)**: Because `x = 0` is a root and `1/0` is undefined, the polynomial itself is never falsely labeled reciprocal. Instead, the system factors out `xᵐ` and separately checks whether the reduced nonzero factor `Q(x)` is reciprocal or anti-reciprocal.
- **No false substitution**: Reciprocal substitution `y = x + 1/x` is applied *only* to even-degree Type I reciprocal factors (directly, or after stripping guaranteed `(x + 1)`, `(x − 1)`, or `(x² − 1)` factors).
- **Complex roots**: Non-real complex roots are never plotted as x-axis intersections; they appear separately in the Complex Roots panel and Argand plane diagram (`|z| = 1` unit circle shown for reference).
- **No database required**: Analysis history and dashboard metrics live strictly in the current browser session (`sessionStorage`).
