"""SentenceTransformer semantic embedding and cosine similarity helper."""

from __future__ import annotations

from typing import Any

import numpy as np


class EmbeddingEngine:
    """Thin deterministic wrapper over SentenceTransformer (`all-MiniLM-L6-v2`)."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2", *, encoder: Any = None) -> None:
        self.model_name = model_name
        self._encoder = encoder

    @property
    def is_loaded(self) -> bool:
        """Return True if an underlying encoder instance is active."""
        return self._encoder is not None

    def load(self) -> None:
        """Load the SentenceTransformer model lazily or during app lifespan."""
        if self._encoder is None:
            from sentence_transformers import SentenceTransformer

            self._encoder = SentenceTransformer(self.model_name)

    def encode(self, texts: list[str]) -> np.ndarray:
        """Return L2-normalized dense embeddings for a batch of input strings."""
        if not texts:
            return np.zeros((0, 384), dtype=np.float32)
        if self._encoder is None:
            self.load()
        vectors = self._encoder.encode(texts, normalize_embeddings=True, convert_to_numpy=True)
        arr = np.asarray(vectors, dtype=np.float32)
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        return arr / norms

    def cosine_similarity(self, text_a: str, text_b: str) -> float:
        """Compute bounded `[0.0, 1.0]` semantic similarity between two texts."""
        if not text_a.strip() or not text_b.strip():
            return 0.0
        vecs = self.encode([text_a, text_b])
        score = float(np.dot(vecs[0], vecs[1]))
        return round(max(0.0, min(1.0, score)), 4)

    def batch_similarity(self, query: str, candidates: list[str]) -> list[float]:
        """Compute bounded `[0.0, 1.0]` similarity scores between `query` and each candidate."""
        if not candidates or not query.strip():
            return [0.0 for _ in candidates]
        vecs = self.encode([query, *candidates])
        query_vec = vecs[0]
        candidate_vecs = vecs[1:]
        scores = np.dot(candidate_vecs, query_vec)
        return [round(max(0.0, min(1.0, float(s))), 4) for s in scores]
