# AI Recruiter Copilot

A demo project showing resume ingestion, local embeddings, vector retrieval, LLM re-ranking with evidence, and RAG chat with SSE streaming.

## Architecture / storage decision

This starter deliberately does **not** use Django models or migrations:
- **Qdrant** stores resume chunk vectors and the metadata payload needed for retrieval.
- **Django** serves the API and frontend; it is not used as a relational data store.
- **Chat history** is saved as small JSON files under `data/` for a local single-user demo.
- Uploaded resume files are processed in memory and are not retained by the app.

This keeps the demo focused on AI/LLM engineering. For production or multiple recruiters, add authentication, tenant isolation, durable chat storage (Postgres/Redis), file lifecycle controls, and audit logging.

## Requirements

- Python 3.10+
- Docker Desktop / Docker Engine
- Groq API key

## Run locally

```bash
# 1. Create and activate a virtual environment
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# macOS/Linux:
source .venv/bin/activate

# 2. Install packages
pip install -r requirements.txt

# 3. Configure environment
# Windows PowerShell:
Copy-Item .env.example .env
# macOS/Linux:
cp .env.example .env
# Add your GROQ_API_KEY to .env

# 4. Start Qdrant
docker compose up -d

# 5. Start Django ASGI server
uvicorn config.asgi:application --reload
```

Open http://127.0.0.1:8000

The first FastEmbed run downloads the embedding model. Qdrant data persists in the Docker volume.

## API

- `GET /api/health/` — Qdrant connectivity.
- `POST /api/ingest/` — multipart form; use `resumes` for one or more PDF/DOCX files.
- `POST /api/search/` — JSON: `{"job_description":"...", "minimum_experience":1}`.
- `POST /api/chat/` — JSON: `{"question":"...", "session_id":"demo", "history":[]}`; returns SSE events.

## Important implementation notes

1. Qdrant payload filtering for experience requires a numeric `total_experience_years`. Unknown experience values are not included when a minimum is specified.
2. The current section splitter is intentionally lightweight. Improve it with heading normalization and sentence-aware chunking as a next iteration.
3. The demo uses a 384-dimensional vector size for `BAAI/bge-small-en-v1.5`. If you change embedding models, update `VECTOR_SIZE` and recreate the collection.
4. The current ingestion endpoint indexes chunks. Re-uploading the same file creates a new candidate ID; add deduplication and deletion endpoints before production use.
5. The chat endpoint accepts history from the browser and persists the latest exchange in JSON. It is a demo convenience, not secure multi-user conversation storage.
6. Scoring is an assistive relevance estimate, not an automated hiring decision. Keep the process job-related, evidence-grounded, and human-reviewed.

## Evaluation plan

Create a labelled set of synthetic resumes and job descriptions. For each JD, manually label relevant candidates, then compare:
- Groq-only ranking over the full candidate profile set.
- Qdrant retrieval followed by Groq re-ranking.

Measure Precision@3, Recall@5, nDCG@5, average query latency, and token usage. Only publish measured values in your resume/README.

## Suggested next improvements

- Pydantic schemas for JD extraction and ranking output validation.
- Structured section extraction (experience, projects, skills) and sentence-aware chunking.
- Candidate-level deduplication and Qdrant delete/update operations.
- Better evaluation harness and prompt-injection test cases.
- Authentication, authorization, privacy controls, and production persistence.
