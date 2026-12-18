from __future__ import annotations

import os
import time
from typing import Sequence

import torch
from sentence_transformers import CrossEncoder, SentenceTransformer

DEFAULT_EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"
DEFAULT_RERANKER_MODEL = "cross-encoder/ms-marco-MiniLM-L-6-v2"
BGE_QUERY_INSTRUCTION = "Represent this sentence for searching relevant passages: "


class MLEngine:
    """Manages the bi-encoder embedding model and cross-encoder reranker."""

    def __init__(
        self,
        embedding_model_name: str | None = None,
        reranker_model_name: str | None = None,
        device: str | None = None,
    ) -> None:
        self.embedding_model_name = embedding_model_name or os.getenv(
            "EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL
        )
        self.reranker_model_name = reranker_model_name or os.getenv(
            "RERANKER_MODEL", DEFAULT_RERANKER_MODEL
        )
        self.device = device or os.getenv(
            "ML_DEVICE", "cuda" if torch.cuda.is_available() else "cpu"
        )
        self.embedder: SentenceTransformer | None = None
        self.reranker: CrossEncoder | None = None
        self.embedding_dim: int = 384

    @property
    def is_loaded(self) -> bool:
        return self.embedder is not None and self.reranker is not None

    def load(self) -> None:
        if self.embedder is None:
            self.embedder = SentenceTransformer(
                self.embedding_model_name, device=self.device
            )
            dim = self.embedder.get_sentence_embedding_dimension()
            if dim is not None:
                self.embedding_dim = int(dim)
        if self.reranker is None:
            self.reranker = CrossEncoder(
                self.reranker_model_name, device=self.device, max_length=512
            )

    def _prepare_texts(self, texts: Sequence[str], is_query: bool) -> list[str]:
        if is_query and "bge-" in self.embedding_model_name.lower():
            return [f"{BGE_QUERY_INSTRUCTION}{t}" for t in texts]
        return list(texts)

    def embed(self, texts: Sequence[str], is_query: bool = False) -> tuple[list[list[float]], float]:
        if self.embedder is None:
            self.load()
        assert self.embedder is not None

        prepared = self._prepare_texts(texts, is_query=is_query)
        t0 = time.perf_counter()
        vectors = self.embedder.encode(
            prepared,
            batch_size=32,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
        return vectors.tolist(), latency_ms

    def rerank(
        self,
        query: str,
        candidates: Sequence[tuple[str, str]],
        top_k: int | None = None,
    ) -> tuple[list[tuple[str, float]], float]:
        if self.reranker is None:
            self.load()
        assert self.reranker is not None

        pairs = [(query, text) for _, text in candidates]
        t0 = time.perf_counter()
        scores = self.reranker.predict(
            pairs,
            batch_size=32,
            show_progress_bar=False,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        scored = [
            (doc_id, float(score))
            for (doc_id, _), score in zip(candidates, scores)
        ]
        scored.sort(key=lambda item: item[1], reverse=True)
        if top_k is not None:
            scored = scored[:top_k]
        return scored, latency_ms
