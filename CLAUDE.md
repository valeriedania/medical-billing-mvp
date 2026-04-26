# CLAUDE.md — ClaimReady Development Guide

## What is ClaimReady?

ClaimReady is a pre-submission claim validation API for dermatology practices. Instead of submitting CMS-1500 claims blind and eating 5–15% denial rates, ClaimReady runs 40+ readiness rules *before* submission and returns a denial risk score (Low / Medium / High) with fix guidance for every failing rule.

The backend validates CPT-to-ICD pairings, checks payer-specific fields, verifies patient demographics, and flags missing data that would trigger a denial. The frontend lets billers upload a claim CSV or fill out a form, see exactly what's wrong, and fix it before it leaves the office.

## Architecture

```
medical-billing-mvp/
├── src/
│   ├── main.py              # FastAPI app — all endpoints, models, rule engine
│   └── models.py            # SQLAlchemy ORM models (Claim table, ClaimStatus enum)
├── frontend/
│   ├── app/
│   │   ├── page.js          # Main UI — claim form, CSV upload, readiness display
│   │   ├── layout.js        # Root layout with app shell
│   │   └── globals.css      # All styles (no Tailwind — plain CSS)
│   ├── package.json
│   └── next.config.js
├── tests/
│   ├── test_claim_readiness.py   # Core readiness endpoint tests
│   └── test_eligibility.py       # Health check + eligibility tests
├── scripts/
│   ├── quick_test.sh         # curl-based smoke test
│   ├── share_local.sh        # Cloudflare tunnel for local sharing
│   ├── sample_claim.csv      # Passing claim fixture
│   └── sample_claim_fail.csv # Failing claim fixture
├── config/                   # Reserved for payer rule configs (future)
├── .github/workflows/        # CI/CD pipelines
├── DESIGN_SYSTEM.md          # Visual design tokens and component specs
├── requirements.txt          # Python dependencies
└── .env.example              # Environment template
```

**Backend:** Python 3.11+ / FastAPI. Single-module app in `src/main.py`. Pydantic v2 for request/response validation. In-memory dict storage for MVP (SQLAlchemy models exist in `src/models.py` but aren't wired up yet).

**Frontend:** Next.js 14 (App Router) / React 18. JavaScript (not TypeScript). Plain CSS in `globals.css`. No component library — everything is in `page.js`.

**Database:** SQLAlchemy ORM defined in `src/models.py` with a `claims` table. Currently unused — the MVP uses in-memory `patients_store` and `insurance_store` dicts. Alembic is in `requirements.txt` but migrations haven't been initialized.

## Running the App

```bash
# Backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn src.main:app --reload --port 8000

# Frontend (separate terminal)
cd frontend && npm install && npm run dev
```

The frontend expects the API at `http://localhost:8000` (configured via `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`).

## Running Tests

```bash
# All tests
pytest tests/ -v

# With coverage
pytest tests/ --cov=src --cov-report=term-missing

# Specific test file
pytest tests/test_claim_readiness.py -v
```

Tests use `fastapi.testclient.TestClient` — no async test fixtures needed for the current endpoints.

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/health` | Health check |
| `POST` | `/api/patients` | Create patient record |
| `POST` | `/api/insurance` | Create insurance record |
| `POST` | `/api/claim-readiness` | Run readiness rules against a claim |
| `POST` | `/api/claim-readiness/upload` | Upload CSV, parse, run readiness |
| `POST` | `/api/verify-eligibility` | Eligibility verification (placeholder) |
| `POST` | `/api/telemetry/log` | Log frontend events |
| `POST` | `/api/feedback` | Collect user feedback |

### Response Shapes

**Readiness response:**
```json
{
  "readiness_status": "Ready" | "Ready with Warnings" | "Not Ready",
  "denial_risk": "Low" | "Medium" | "High",
  "rules": [
    {
      "code": "PATIENT_EXISTS",
      "rule_name": "patient_exists",
      "status": "pass" | "fail",
      "severity": "blocker" | "warning",
      "message": "Patient record found",
      "fix_guidance": "No action needed.",
      "help_link": null
    }
  ]
}
```

## Rule Engine

Rules are evaluated in `src/main.py` inside the `/api/claim-readiness` handler. Each rule produces a `RuleResult` with a status (pass/fail), severity tier, human-readable message, and fix guidance.

**Severity tiers:**
- **BLOCKER** — claim will be denied. Must fix before submission. Examples: missing patient record, no insurance, invalid member ID, no date of service, missing provider NPI, duplicate claim.
- **WARNING** — claim may be denied or delayed. Should fix but not a hard stop. Examples: missing CPT code, no modifier, fee schedule mismatch, missing phone number.

**Denial risk scoring:**
- Any failing BLOCKER rule → **High** risk
- Only WARNING failures → **Medium** risk
- All rules pass → **Low** risk

## Code Conventions

### Python (Backend)
- **Linting:** Ruff (line length 88, Python 3.11 target). Run `ruff check src/ tests/`.
- **Formatting:** Ruff format. Run `ruff format src/ tests/`.
- **Type checking:** mypy. Run `mypy src/`.
- **Models:** All request/response shapes use Pydantic `BaseModel`. Use `Optional[X]` for nullable fields.
- **Enums:** Use `str, Enum` for values that serialize to JSON (e.g., `RuleStatus`, `RuleSeverity`).
- **New endpoints:** Follow the existing pattern — Pydantic model in, Pydantic model out. Add tests.
- **No raw SQL in application code.** Use SQLAlchemy ORM when database is wired up.

### JavaScript (Frontend)
- **Framework:** Next.js 14 App Router. Pages are React Server Components by default; use `"use client"` when state is needed.
- **Styling:** Plain CSS in `globals.css`. Follow the class naming in `DESIGN_SYSTEM.md`. No Tailwind.
- **API calls:** Use `fetch()` with the base URL from `process.env.NEXT_PUBLIC_API_BASE_URL`.
- **State:** `useState` for form fields, `useEffect` for side effects. No state management library.

### Testing
- All new endpoints must have corresponding tests in `tests/`.
- Tests use `fastapi.testclient.TestClient` with the `app` instance from `src.main`.
- Target 80% coverage on new code. Run `pytest --cov=src --cov-report=term-missing`.
- Test files are named `test_<feature>.py`.

### Git & PRs
- **Conventional commits:** `feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `test:`, `refactor:`
- PR descriptions must reference the issue they close.
- No PRs over 400 lines without explicit approval.
- Branch naming: `feat/short-description`, `fix/short-description`

## Domain Glossary

| Term | Meaning |
|------|---------|
| **CPT code** | Current Procedural Terminology — identifies the medical service performed (e.g., 99213 = office visit) |
| **ICD-10 code** | Diagnosis code — what the patient has (e.g., L70.0 = acne vulgaris) |
| **Payer** | Insurance company receiving the claim |
| **Member ID** | Patient's insurance ID number |
| **NPI** | National Provider Identifier — 10-digit provider number |
| **CLIA** | Clinical Laboratory Improvement Amendments number — required for lab services |
| **CMS-1500** | Standard paper/electronic claim form used by providers |
| **Denial risk** | Likelihood the payer rejects the claim (Low/Medium/High) |
| **Modifier** | 2-character code appended to CPT to provide additional context |
| **Diagnosis pointer** | Links a line item's CPT code to one or more ICD-10 codes |
| **NDC** | National Drug Code — required when billing for drugs/supplies |
| **Fee schedule** | Contracted rates between provider and payer |
| **Prior authorization** | Pre-approval required by payer before certain services |

## Environment Variables

See `.env.example` for the full list. Key variables:

| Variable | Purpose | Default |
|----------|---------|---------|
| `ENV` | Runtime environment | `development` |
| `DATABASE_URL` | SQLAlchemy connection string | `sqlite:///./medical_billing.db` |
| `INSURANCE_API_KEY` | Eligibility API key (not used in MVP) | `your_key_here` |
| `INSURANCE_API_URL` | Eligibility API base URL | `https://api.provider.com` |
| `LOG_LEVEL` | Python logging level | `INFO` |
| `CORS_ORIGINS` | Allowed CORS origins (JSON array or `*`) | `["http://localhost:3000"]` |

**Never commit `.env` files.** Use `.env.example` as the template.

## Known Limitations (MVP)

- Storage is in-memory — data resets on server restart.
- Eligibility verification (`/api/verify-eligibility`) is a placeholder.
- No authentication or multi-tenancy.
- SQLAlchemy models exist but aren't connected to the endpoints yet.
- Alembic migrations haven't been initialized.
- Frontend is a single 1,400-line `page.js` — needs component extraction.
