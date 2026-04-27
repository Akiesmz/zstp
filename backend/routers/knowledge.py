"""
知识图谱 API 路由
"""
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from ..services.graph_builder import (
    get_full_knowledge_graph,
    get_document_knowledge_graph,
    get_node_details,
    get_connected_nodes
)
from ..models.schemas import KGResponse

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


@router.get("/graph", response_model=KGResponse)
async def get_graph():
    """
    获取完整知识图谱
    """
    return get_full_knowledge_graph()


@router.get("/graph/doc/{doc_id}", response_model=KGResponse)
async def get_doc_graph(doc_id: int):
    """
    获取指定文档的知识图谱
    """
    return get_document_knowledge_graph(doc_id)


@router.get("/node/{node_id}")
async def get_node(node_id: str):
    """
    获取节点详情
    """
    node = get_node_details(node_id)

    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    # 获取关联节点
    connected = get_connected_nodes(node_id)

    return {
        "node": node,
        "connected": connected
    }


@router.get("/search")
async def search_nodes(
    q: str = Query(..., description="搜索关键词"),
    node_type: Optional[str] = Query(None, description="节点类型过滤")
):
    """
    搜索节点
    """
    from ..database import get_db_cursor
    import json

    with get_db_cursor() as cursor:
        if node_type:
            cursor.execute("""
                SELECT * FROM kg_nodes
                WHERE (label LIKE ? OR aliases LIKE ?) AND type = ?
            """, (f"%{q}%", f"%{q}%", node_type))
        else:
            cursor.execute("""
                SELECT * FROM kg_nodes
                WHERE label LIKE ? OR aliases LIKE ?
            """, (f"%{q}%", f"%{q}%"))

        rows = cursor.fetchall()

        nodes = []
        for row in rows:
            aliases = []
            if row["aliases"]:
                try:
                    aliases = json.loads(row["aliases"])
                except:
                    pass

            nodes.append({
                "id": row["id"],
                "label": row["label"],
                "aliases": aliases,
                "type": row["type"],
                "description": row["description"]
            })

        return {"nodes": nodes, "count": len(nodes)}
