# Equatrix Backend — FastAPI Mathematical Engine

Python/FastAPI backend powering the **Reciprocal Equation Solver and Mathematical Analysis System**.

Uses **SymPy**, **NumPy**, **SciPy**, and **Matplotlib** to perform real symbolic and numerical computation with strict input validation (never uses Python `eval()`).

## Folder Structure

```text
backend/
  app/
    main.py                    # FastAPI app, CORS, global error handlers
    routes/
      analysis.py              # POST /api/analysis/analyze (+ /api/analyze, GET /api/examples)
      solver.py                # POST /api/solver/solve (+ /api/solve)
      modelling.py             # POST /api/modelling/convert (+ /api/model)
      verification.py          # POST /api/verification/verify
      graph.py                 # POST /api/graph/generate (+ /api/graph, /api/graph/plot-image)
    services/
      parser_service.py        # Safe SymPy polynomial & rational parser
      reciprocal_service.py    # Reciprocal & anti-reciprocal detector
      solver_service.py        # y = x + 1/x substitution, symbolic & numerical solver
      modelling_service.py     # Rational-to-polynomial conversion & extraneous root detection
      verification_service.py  # Exact symbolic & numerical residual verification + pairing
      graph_service.py         # Curve data & Matplotlib PNG generation
    schemas/
      equation_schema.py       # Pydantic request & response schemas
    utils/
      validators.py            # Input allowlist, syntax, exponent & range validation
  tests/
    test_math_and_api.py       # Pytest unit & REST API integration suite
  requirements.txt
  README.md
```

## Setup & Installation

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

*(On macOS/Linux, activate with `source .venv/bin/activate`.)*

## Starting the Server

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI documentation is served at:
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

## API Endpoints

| Method | Endpoint | Response | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | JSON | Service health check. |
| `GET` | `/api/examples` | JSON | Curated input example equations. |
| `POST` | `/api/analysis/analyze` | JSON | Parses polynomial, extracts coefficients, checks symmetry, classifies Type I reciprocal / Type II anti-reciprocal / non-reciprocal / special cases. |
| `POST` | `/api/solver/solve` | JSON | Full analysis, factorization, valid `y = x + 1/x` substitution (or alternative method), 10 structured derivation steps, and verified real/complex roots. |
| `POST` | `/api/modelling/convert` | JSON | Converts reciprocal/rational expressions (e.g., `x + 1/x = -1`) to polynomial form (`x^2 + x + 1 = 0`), records excluded domain values, flags extraneous roots, and optionally solves. |
| `POST` | `/api/verification/verify` | JSON | Verifies user-supplied candidate roots (or all solved roots if `roots` is omitted) by substituting into `P(x)` and reporting exact vs. approximate residual status. |
| `POST` | `/api/graph/generate` | `image/png` | Renders and returns a Matplotlib PNG graph with origin axes, grid lines, and real root markers (complex roots noted separately). |
| `POST` | `/api/graph` | JSON | Returns sampled curve coordinates, real root markers, and separated complex roots for interactive frontend plotting. |
| `POST` | `/api/graph/plot-image` | JSON | Returns the Matplotlib PNG base64-encoded for direct browser download. |

*(Short aliases `/api/analyze`, `/api/solve`, and `/api/model` are also registered for compatibility with the React frontend.)*

## Security & Error Handling

- **No `eval()` / `exec()`**: Inputs are normalized, checked against a strict character and identifier allowlist (`x`, `sqrt`, digits, operators, parentheses, `=`), bounded in length and exponent size, and parsed with SymPy's `parse_expr` with empty `__builtins__`.
- **No leaked stack traces**: Global exception handlers return structured JSON (`error`, `detail`, `code`) with meaningful HTTP status codes (`400`, `422`, `500`).
- **CORS**: Preconfigured for `http://localhost:5173`, `http://127.0.0.1:5173`, `4173`, and `3000` (override/extend via `CORS_ORIGINS`).

## Running Tests

```powershell
.\.venv\Scripts\python.exe -m pytest tests -v
```
