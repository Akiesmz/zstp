"""
向量存储服务 - ChromaDB 封装
"""
from typing import List, Optional, Tuple
import numpy as np
import logging

from ..database import vector_store
from .embedding import embedding_service

logger = logging.getLogger(__name__)


def add_document_chunks(doc_id: int, doc_name: str, chunks: List[dict]):
    """
    将文档块添加到向量存储

    Args:
        doc_id: 文档 ID
        doc_name: 文档名称
        chunks: 分块列表，每个块包含 "text", "page_start", "page_end", "chunk_index"
    """
    # 提取文本
    texts = [chunk["text"] for chunk in chunks]

    # 生成向量
    logger.info(f"开始为 {len(texts)} 个文本块生成嵌入向量...")
    embeddings = embedding_service.encode(texts)
    logger.info(f"嵌入向量生成完成")

    # 存储到 ChromaDB
    vector_store.add_chunks(
        chunks=texts,
        doc_id=doc_id,
        doc_name=doc_name,
        embeddings=embeddings.tolist()
    )

    logger.info(f"已存储 {len(texts)} 个块到 ChromaDB")


def search_similar_chunks(
    query: str,
    n_results: int = 5,
    doc_id: Optional[int] = None
) -> Tuple[List[dict], List[float]]:
    """
    搜索相似的文档块

    Args:
        query: 查询文本
        n_results: 返回数量
        doc_id: 可选，限定文档 ID

    Returns:
        Tuple of (chunks, scores)
    """
    # 生成查询向量
    query_embedding = embedding_service.encode_single(query)

    # 搜索
    results = vector_store.query(
        query_embedding=query_embedding.tolist(),
        n_results=n_results,
        doc_id=doc_id
    )

    # 解析结果
    chunks = []
    scores = []

    if results["documents"] and results["documents"][0]:
        for i, doc in enumerate(results["documents"][0]):
            metadata = results["metadatas"][0][i]
            distance = results["distances"][0][i] if "distances" in results else 0

            # 将距离转换为相似度分数
            score = 1.0 / (1.0 + distance)

            chunks.append({
                "text": doc,
                "doc_id": metadata.get("doc_id"),
                "doc_name": metadata.get("doc_name"),
                "chunk_index": metadata.get("chunk_index"),
                "score": score
            })
            scores.append(score)

    return chunks, scores


def delete_document_vectors(doc_id: int):
    """删除文档的所有向量"""
    vector_store.delete_doc_chunks(doc_id)
