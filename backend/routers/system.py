"""
系统设置 API 路由
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..database import get_db_cursor

router = APIRouter(prefix="/api/system", tags=["system"])


class SystemConfigUpdate(BaseModel):
    api_key: str | None = None
    api_url: str | None = None
    llm_model: str | None = None
    chunk_size: int | None = None
    chunk_overlap: int | None = None
    embedding_model: str | None = None


@router.get("/config")
async def get_config():
    """
    获取系统配置
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM system_config WHERE id = 1")
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Configuration not found")
        return {
            "api_key": row["api_key"] or "",
            "api_url": row["api_url"] or "",
            "llm_model": row["llm_model"] or "qwen3-32b",
            "chunk_size": row["chunk_size"] or 500,
            "chunk_overlap": row["chunk_overlap"] or 50,
            "embedding_model": row["embedding_model"] or "bge-m3",
        }


@router.put("/config")
async def update_config(data: SystemConfigUpdate):
    """
    更新系统配置
    """
    updates = []
    params = []

    if data.api_key is not None:
        updates.append("api_key = ?")
        params.append(data.api_key)
    if data.api_url is not None:
        updates.append("api_url = ?")
        params.append(data.api_url)
    if data.llm_model is not None:
        updates.append("llm_model = ?")
        params.append(data.llm_model)
    if data.chunk_size is not None:
        updates.append("chunk_size = ?")
        params.append(data.chunk_size)
    if data.chunk_overlap is not None:
        updates.append("chunk_overlap = ?")
        params.append(data.chunk_overlap)
    if data.embedding_model is not None:
        updates.append("embedding_model = ?")
        params.append(data.embedding_model)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")

    updates.append("updated_at = CURRENT_TIMESTAMP")

    with get_db_cursor() as cursor:
        sql = f"UPDATE system_config SET {', '.join(updates)} WHERE id = 1"
        cursor.execute(sql, params)

    return {"message": "Configuration updated"}
