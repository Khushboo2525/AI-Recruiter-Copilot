from pathlib import Path
from pypdf import PdfReader
from docx import Document

def extract_text(uploaded_file) -> str:
    suffix = Path(uploaded_file.name).suffix.lower()
    uploaded_file.seek(0)
    if suffix == ".pdf":
        reader = PdfReader(uploaded_file)
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif suffix == ".docx":
        doc = Document(uploaded_file)
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                parts.append(" | ".join(cell.text.strip() for cell in row.cells if cell.text.strip()))
        text = "\n".join(parts)
    else:
        raise ValueError(f"Unsupported file type: {suffix}. Only PDF and DOCX are supported.")
    if not text.strip():
        raise ValueError(f"No extractable text found in {uploaded_file.name}. Scanned PDFs need OCR.")
    return text

def split_into_chunks(text: str, max_chars: int = 1100, overlap: int = 120):

    lines = [line.strip() for line in text.splitlines() if line.strip()]

    sections = []

    current_label = "General"
    current = []

    section_keywords = {
        "Education": [
            "education",
            "academic background",
            "educational qualifications",
            "education details",
            "academics",
            "qualification"
        ],
        "Experience": [
            "experience",
            "work history",
            "employment",
            "professional experience",
            "work experience"
        ],
        "Projects": [
            "projects",
            "personal projects",
            "academic projects"
        ],
        "Skills": [
            "technical skills",
            "skills",
            "technologies",
            "technical expertise"
        ],
        "Certifications": [
            "certifications",
            "certificates",
            "licenses"
        ]
    }

    for line in lines:

        low = line.lower().strip(" :|-")

        detected_section = None

        if len(line) < 80:
            for section, keywords in section_keywords.items():

                if any(
                    low == keyword or low.startswith(keyword + " ")
                    for keyword in keywords
                ):
                    detected_section = section
                    break

        if detected_section:

            if current:
                sections.append(
                    (current_label, "\n".join(current))
                )

            current_label = detected_section
            current = []

        else:
            current.append(line)

    if current:
        sections.append(
            (current_label, "\n".join(current))
        )

    chunks = []

    for label, content in sections:

        start = 0

        while start < len(content):

            part = content[start:start + max_chars]

            if part.strip():

                chunks.append({
                    "section": label,
                    "text": f"Section: {label}\n{part}"
                })

            if start + max_chars >= len(content):
                break

            start += max_chars - overlap

    return chunks or [
        {
            "section": "General",
            "text": text[:max_chars]
        }
    ]
