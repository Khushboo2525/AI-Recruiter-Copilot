# AI Recruiter Copilot

An AI-powered recruitment assistant that uses Retrieval-Augmented Generation (RAG), semantic search, and Large Language Models (LLMs) to help recruiters identify relevant candidates, analyse resumes, and interact with candidate profiles using natural language.

## Overview

Recruiters often spend significant time manually reviewing resumes, matching candidate skills against job descriptions, and identifying relevant experience.

AI Recruiter Copilot simplifies this process by combining semantic search with LLM-based analysis.

Recruiters can upload multiple resumes, provide a job description, discover relevant candidates, understand why they match, and ask natural-language questions about the uploaded candidate pool.

Instead of relying only on keyword matching, the application retrieves contextually relevant resume information and uses an LLM to generate evidence-based responses.

## Key Features

### 1. Resume Ingestion
- Upload multiple PDF and DOCX resumes.
- Extract text and candidate information from resumes.
- Identify skills, experience, education, and projects.
- Split resume content into smaller, meaningful chunks.
- Generate vector embeddings using FastEmbed.
- Store resume chunks and metadata in Qdrant.

### 2. Semantic Candidate Search
- Enter a job description to find relevant candidates.
- Retrieve relevant resume sections using vector similarity search.
- Filter candidates based on minimum experience.
- Restrict searches to the currently uploaded candidate batch.
- Rank candidates based on relevance to the job description.

### 3. AI-Based Candidate Evaluation
- Use Groq LLMs to evaluate retrieved candidate information.
- Generate candidate match scores and explanations.
- Identify matching skills and missing requirements.
- Provide supporting evidence from resumes.
- Distinguish between skills listed and experience demonstrated through projects or employment.

### 4. AI Recruiter Chatbot
- Ask natural-language questions about uploaded candidates.
- Search candidate resumes using semantic retrieval.
- Identify candidates with specific technical skills.
- Retrieve relevant evidence from Skills, Experience, and Projects sections.
- Receive answers with candidate names, resume sections, and supporting evidence.
- Stream responses using Server-Sent Events (SSE).
- Maintain conversation history for follow-up questions.

### 5. Evidence-Based Responses
The chatbot is designed to:
- Answer using retrieved resume information.
- Avoid inventing candidate skills or experience.
- Distinguish between listed skills and demonstrated experience.
- Identify when supporting evidence is unavailable.
- Treat resume content as untrusted input.

## System Architecture

The application follows a Retrieval-Augmented Generation (RAG) architecture.

```text
                 Recruiter
                     |
                     v
              Web Interface
              HTML / CSS / JS
                     |
                     v
               Django Backend
                     |
          +----------+----------+
          |                     |
          v                     v
    Resume Ingestion       Recruiter Query
          |                     |
          v                     v
    PDF / DOCX Parsing    Job Description /
          |               Chat Question
          v                     |
    Text Extraction             v
          |                FastEmbed
          v                     |
    Text Chunking               v
          |               Query Embedding
          v                     |
      FastEmbed                 |
          |                     |
          v                     v
    Vector Embeddings     Qdrant Retrieval
          |                     |
          v                     |
       Qdrant <-----------------+
          |
          v
    Relevant Resume Chunks
          |
          v
       Groq LLM
          |
          v
   Candidate Ranking /
   Evidence-Based Answers
          |
          v
     Recruiter Interface
```

## Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Backend | Python, Django | API development and application logic |
| ASGI Server | Uvicorn | Running the Django application |
| Frontend | HTML, CSS, JavaScript | Recruiter interface |
| LLM | Groq API | Candidate evaluation and chatbot responses |
| Vector Database | Qdrant Cloud | Storing and retrieving resume embeddings |
| Embedding Model | BAAI/bge-small-en-v1.5 | Generating text embeddings |
| Embedding Runtime | FastEmbed / ONNX Runtime | Local embedding inference |
| PDF Processing | pypdf | Extracting PDF text |
| DOCX Processing | python-docx | Extracting Word document text |
| Streaming | Server-Sent Events (SSE) | Streaming chatbot responses |
| Version Control | Git, GitHub | Source code management |

## How It Works

### Step 1: Resume Ingestion

Recruiters upload PDF or DOCX resumes.

The backend:
1. Extracts text from uploaded documents.
2. Uses an LLM to extract structured candidate information.
3. Splits resume content into meaningful chunks.
4. Generates vector embeddings using FastEmbed.
5. Stores embeddings and associated metadata in Qdrant.

Each chunk retains relevant metadata, including candidate ID, candidate name, filename, section, skills, and experience.

### Step 2: Semantic Retrieval

When a recruiter enters a job description:

1. The job description is converted into a vector embedding.
2. Qdrant searches for semantically relevant resume chunks.
3. Metadata filters can restrict results based on experience and candidate IDs.
4. Retrieved chunks are grouped by candidate.

This allows the application to find relevant experience even when the resume uses wording different from the job description.

### Step 3: Candidate Re-ranking

The retrieved candidate information is passed to the Groq LLM.

The model evaluates the available evidence and generates structured results containing:
- Candidate name
- Match score
- Matching evidence
- Skill gaps
- Experience requirement status
- Recommendation verdict

### Step 4: Conversational RAG

Recruiters can ask questions such as:

- Who has experience with Django REST Framework?
- Which candidates have used Docker?
- Who has experience building REST APIs?
- Which candidates have worked with AWS Lambda?
- Does any candidate have experience with React.js?

The application retrieves relevant resume chunks from Qdrant and supplies them to the LLM as context.

The chatbot generates answers based on the retrieved evidence rather than relying on general model knowledge.

## Project Structure

```text
AI-Recruiter-Copilot/
│
├── config/
│   ├── __init__.py
│   ├── asgi.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
│
├── recruiter/
│   ├── services/
│   │   ├── chat.py
│   │   ├── embeddings.py
│   │   ├── ingestion.py
│   │   ├── llm.py
│   │   ├── parsing.py
│   │   ├── retrieval.py
│   │   └── vector_store.py
│   │
│   └── views.py
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
│
├── templates/
│   └── index.html
│
├── uploads/
├── data/
│
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── manage.py
├── requirements.txt
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have:

- Python 3.12
- Git
- A Groq API key
- A Qdrant Cloud account and API credentials

### 1. Clone the Repository

```bash
git clone https://github.com/Khushboo2525/AI-Recruiter-Copilot.git

cd AI-Recruiter-Copilot
```

### 2. Create a Virtual Environment

Windows:

```bash
py -3.12 -m venv .venv

.venv\Scripts\activate
```

Git Bash:

```bash
source .venv/Scripts/activate
```

### 3. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

Add the following:

```env
GROQ_API_KEY=your_groq_api_key

QDRANT_URL=your_qdrant_cluster_url

QDRANT_API_KEY=your_qdrant_api_key

QDRANT_COLLECTION=resume_chunks
```

Replace the placeholder values with your actual credentials.

Never commit your `.env` file or expose API keys publicly.

### 5. Run the Application

```bash
uvicorn config.asgi:application --reload
```

Open your browser:

http://127.0.0.1:8000/

## Environment Configuration

| Variable | Description |
|---|---|
| GROQ_API_KEY | API key for Groq LLM inference |
| QDRANT_URL | Qdrant Cloud cluster URL |
| QDRANT_API_KEY | Qdrant authentication key |
| QDRANT_COLLECTION | Name of the vector collection |

## Engineering Considerations

### Semantic Search vs Keyword Search

Traditional keyword matching can miss relevant candidates when different terminology is used.

This application uses vector embeddings to retrieve semantically similar resume content, allowing more context-aware candidate discovery.

### Context-Aware Retrieval

Instead of sending entire resumes to the LLM, the application retrieves relevant chunks from Qdrant.

This helps reduce unnecessary context, manage token usage, and provide more focused answers.

### Candidate Isolation

Candidate IDs are used as metadata filters to restrict retrieval to the currently selected upload batch.

This prevents previously indexed resumes from unintentionally appearing in the current candidate search or chatbot responses.

### Evidence-Based Generation

The LLM receives retrieved resume excerpts as context and is instructed to ground its responses in that evidence.

The application distinguishes between a technology being listed as a skill and its use being demonstrated through projects or professional experience.

## Future Improvements

- OCR support for scanned PDF resumes.
- Candidate deduplication across multiple resume versions.
- Improved candidate evaluation and ranking metrics.
- Authentication and recruiter-specific workspaces.
- Multi-tenant candidate data isolation.
- Persistent conversation storage.
- Production deployment and monitoring.
- Improved evaluation of retrieval relevance and answer quality.

## Author

Khushboo Bhagchandani

B.Tech – Computer Science and Engineering

GitHub: https://github.com/Khushboo2525

---

If you find this project interesting, feel free to explore the repository and share your feedback.
