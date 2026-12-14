import os
import uuid

from qdrant_client import QdrantClient, models

from .embeddings import embed_texts, embed_query


_client = None

COLLECTION = os.getenv("QDRANT_COLLECTION", "resume_chunks")
VECTOR_SIZE = 384


def client():
    global _client

    if _client is None:
        url = os.getenv("QDRANT_URL", "http://localhost:6333")
        key = os.getenv("QDRANT_API_KEY") or None

        _client = QdrantClient(
            url=url,
            api_key=key,
            timeout=30
        )

    return _client


def ensure_collection():

    q = client()

    if not q.collection_exists(COLLECTION):
        q.create_collection(
            collection_name=COLLECTION,
            vectors_config=models.VectorParams(
                size=VECTOR_SIZE,
                distance=models.Distance.COSINE
            )
        )

    q.create_payload_index(
        collection_name=COLLECTION,
        field_name="candidate_id",
        field_schema=models.PayloadSchemaType.KEYWORD,
        wait=True
    )

    q.create_payload_index(
        collection_name=COLLECTION,
        field_name="total_experience_years",
        field_schema=models.PayloadSchemaType.FLOAT,
        wait=True
    )


def qdrant_health():
    return client().get_collections()


def upsert_chunks(candidate_id, candidate, chunks):

    ensure_collection()

    client().delete(
        collection_name=COLLECTION,
        points_selector=models.FilterSelector(
            filter=models.Filter(
                must=[
                    models.FieldCondition(
                        key="candidate_id",
                        match=models.MatchValue(value=candidate_id)
                    )
                ]
            )
        ),
        wait=True
    )

    vectors = embed_texts([
        c["text"] for c in chunks
    ])

    points = []

    for i, (chunk, vector) in enumerate(zip(chunks, vectors)):

        payload = {
            "candidate_id": candidate_id,
            "candidate_name": candidate.get("name") or candidate.get("filename"),
            "filename": candidate.get("filename"),
            "email": candidate.get("email"),
            "total_experience_years": candidate.get("total_experience_years"),
            "skills": candidate.get("skills", []),
            "education": candidate.get("education", []),
            "section": chunk["section"],
            "text": chunk["text"],
        }

        point_id = str(
            uuid.uuid5(
                uuid.NAMESPACE_URL,
                f"{candidate_id}:{i}"
            )
        )

        points.append(
            models.PointStruct(
                id=point_id,
                vector=vector,
                payload=payload
            )
        )

    client().upsert(
        collection_name=COLLECTION,
        points=points,
        wait=True
    )


def search_chunks(
    query,
    limit=30,
    minimum_experience=None,
    candidate_ids=None
):
    ensure_collection()

    must_conditions = []

    if minimum_experience is not None:
        must_conditions.append(
            models.FieldCondition(
                key="total_experience_years",
                range=models.Range(gte=float(minimum_experience))
            )
        )

    if candidate_ids:
        must_conditions.append(
            models.FieldCondition(
                key="candidate_id",
                match=models.MatchAny(any=candidate_ids)
            )
        )

    query_filter = (
        models.Filter(must=must_conditions)
        if must_conditions else None
    )

    query_vector = embed_query(query)

    results = client().query_points(
        collection_name=COLLECTION,
        query=query_vector,
        query_filter=query_filter,
        limit=limit,
        with_payload=True
    )

    return results.points


def inspect_candidates():

    ensure_collection()

    records = {}
    offset = None

    while True:
        result, offset = client().scroll(
            collection_name=COLLECTION,
            limit=100,
            offset=offset,
            with_payload=True,
            with_vectors=False
        )

        for point in result:
            p = point.payload or {}
            cid = p.get("candidate_id")

            if cid not in records:
                records[cid] = {
                    "candidate_id": cid,
                    "name": p.get("candidate_name"),
                    "email": p.get("email"),
                    "filename": p.get("filename"),
                    "chunks": 0
                }

            records[cid]["chunks"] += 1

        if offset is None:
            break
