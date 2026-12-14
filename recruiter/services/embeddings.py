import os
from fastembed import TextEmbedding

_model = None

def get_model():
    global _model
    if _model is None:
        _model = TextEmbedding(model_name=os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5"))
    return _model

def embed_texts(texts):
    return [vector.tolist() for vector in get_model().embed(texts)]

def embed_query(text):
    return embed_texts([text])[0]
