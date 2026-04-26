# ClaimReady

[![CI](https://github.com/valeriedania/medical-billing-mvp/actions/workflows/ci.yml/badge.svg)](https://github.com/valeriedania/medical-billing-mvp/actions/workflows/ci.yml)

Pre-submission claim validation API for dermatology practices. ClaimReady runs 40+ readiness rules against CMS-1500 claim data — checking CPT-to-ICD pairings, payer-specific field requirements, patient demographics, and provider data — then returns a denial risk score with fix guidance for every failing rule, *before* the claim is submitted.

## Tech Stack

| Layer | Stack |
|-------|-------|
| **Backend** | Python 3.11+ · FastAPI · Pydantic v2 · SQLAlchemy |
| **Frontend** | Next.js 14 · React 18 · Plain CSS |
| **Database** | PostgreSQL (prod) · SQLite (local) · Alembic migrations |
| **CI/CD** | GitHub Actions · Ruff · mypy · ESLint · Prettier · pip-audit |
| **Quality** | pytest · 80% coverage gate · pre-commit hooks · conventional commits |

## Getting Started

### Backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
uvicorn src.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:3000` and calls the API at `http://localhost:8000`.

### Pre-commit Hooks

```bash
pip install pre-commit
pre-commit install
pre-commit install --hook-type commit-msg
```

This enforces Ruff, mypy, ESLint, Prettier, secret detection, and conventional commit messages on every commit.

## Running Tests

```bash
# Backend tests with coverage
pytest tests/ --cov=src --cov-report=term-missing -v

# Frontend lint
cd frontend && npm run lint
```

## Development Conventions

See **[CLAUDE.md](./CLAUDE.md)** for the full development guide — architecture, API patterns, rule engine details, domain glossary, and code conventions.

## Project Structure

```
├── src/                  # FastAPI backend
│   ├── main.py           # App, endpoints, rule engine
│   └── models.py         # SQLAlchemy ORM models
├── frontend/             # Next.js 14 frontend
│   └── app/              # App Router pages + styles
├── tests/                # pytest test suite
├── scripts/              # Dev utilities + test fixtures
├── config/               # Payer rule configs (future)
├── .github/workflows/    # CI/CD pipelines
├── CLAUDE.md             # Development conventions
└── DESIGN_SYSTEM.md      # Visual design tokens
```
