import json
from django.http import JsonResponse, StreamingHttpResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST
from .services.ingestion import ingest_uploaded_files
from .services.retrieval import rank_candidates
from .services.chat import stream_candidate_chat
from .services.vector_store import qdrant_health

def index(request):
    return render(request, "index.html")

@require_GET
def health(request):
    try:
        qdrant_health()
        return JsonResponse({"status": "ok", "qdrant": "connected"})
    except Exception as exc:
        return JsonResponse({"status": "error", "detail": str(exc)}, status=503)

import traceback

@csrf_exempt
@require_POST
def ingest(request):
    files = request.FILES.getlist("resumes")

    if not files:
        return JsonResponse(
            {"error": "Upload at least one PDF or DOCX resume."},
            status=400
        )

    try:
        results = ingest_uploaded_files(files)

        return JsonResponse({
            "ingested": len(results),
            "candidates": results
        })

    except Exception as exc:
        traceback.print_exc()

        return JsonResponse({
            "error": str(exc)
        }, status=500)
    
@csrf_exempt
@require_POST
def search_candidates(request):
    try:
        payload = json.loads(request.body or "{}")

        jd = payload.get("job_description", "").strip()
        candidate_ids = payload.get("candidate_ids", [])

        if not jd:
            return JsonResponse(
                {"error": "job_description is required"},
                status=400
            )

        if not candidate_ids:
            return JsonResponse(
                {"error": "Upload resumes before searching."},
                status=400
            )

        results = rank_candidates(
            jd,
            candidate_ids=candidate_ids,
            minimum_experience=payload.get("minimum_experience")
        )

        return JsonResponse({"results": results})

    except Exception as exc:
        return JsonResponse({"error": str(exc)}, status=500) 

@csrf_exempt
@require_POST
def chat(request):
    try:
        payload = json.loads(request.body or "{}")

        question = payload.get("question", "").strip()
        candidate_ids = payload.get("candidate_ids", [])

        if not question:
            return JsonResponse(
                {"error": "Question is required."},
                status=400
            )

        if not candidate_ids:
            return JsonResponse(
                {"error": "Please upload resumes before asking questions."},
                status=400
            )

        session_id = payload.get("session_id", "demo-session")
        history = payload.get("history", [])

        response = StreamingHttpResponse(
            stream_candidate_chat(
                question,
                session_id,
                history,
                candidate_ids
            ),
            content_type="text/event-stream"
        )

        response["Cache-Control"] = "no-cache"
        response["X-Accel-Buffering"] = "no"

        return response

    except Exception as exc:
        return JsonResponse(
            {"error": str(exc)},
            status=500
        )