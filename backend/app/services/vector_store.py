import os
from typing import List
import numpy as np
import asyncpg
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
from ..settings import settings

# Initialize async engine for pgvector
engine = create_async_engine(settings.POSTGRES_URL, echo=False)
AsyncSessionLocal = sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

async def get_session() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session

async def upsert_embeddings(ids: List[int], embeddings: List[np.ndarray]):
    """Upsert a list of embeddings into a pgvector table.
    Assumes a table `embeddings` with columns `id INTEGER PRIMARY KEY`, `embedding VECTOR`.
    """
    async for session in get_session():
        if not ids or not embeddings:
            return
        
        # Build parameterized values clause to prevent SQL injection
        params = {}
        values_list = []
        for idx, (id_val, emb_val) in enumerate(zip(ids, embeddings)):
            id_param = f"id_{idx}"
            emb_param = f"emb_{idx}"
            
            # Format vector as postgres array-compatible string
            emb_str = f"[{','.join(map(str, emb_val.tolist()))}]"
            
            params[id_param] = id_val
            params[emb_param] = emb_str
            values_list.append(f"(:{id_param}, :{emb_param})")
            
        values_clause = ",".join(values_list)
        upsert_sql = f"""
        INSERT INTO embeddings (id, embedding)
        VALUES {values_clause}
        ON CONFLICT (id) DO UPDATE SET embedding = EXCLUDED.embedding;
        """
        await session.execute(text(upsert_sql), params)
        await session.commit()

async def query_similar(embedding: np.ndarray, top_k: int = 5) -> List[int]:
    """Return the IDs of the most similar vectors.
    Uses pgvector <=> operator for cosine distance.
    """
    async for session in get_session():
        # Corrected distance operator to <=> (cosine distance)
        sql = text(
            """
            SELECT id FROM embeddings
            ORDER BY embedding <=> :emb LIMIT :k;
            """
        )
        # Pass vector formatted as list/string or list directly
        result = await session.execute(sql, {"emb": embedding.tolist(), "k": top_k})
        rows = result.fetchall()
        return [row[0] for row in rows]
