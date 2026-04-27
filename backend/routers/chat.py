"""
聊天问答 API 路由
"""
import asyncio
from datetime import datetime
import json
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import get_db_cursor
from ..services.vector_store import search_similar_chunks
from ..services.llm_extractor import llm_extractor
from ..services.embedding import init_embedding_model
from ..models.schemas import ChatRequest, ChatResponse, SourceReference, KGResponse, KGNode, KGEdge

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.get("/ask", response_model=ChatResponse)
async def ask_question(
    q: str = Query(..., description="问题内容"),
    conv_id: Optional[int] = Query(None, description="对话 ID")
):
    """
    问答接口：检索相关上下文 + LLM 生成回答
    """
    if not q.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    # 初始化 embedding 模型
    init_embedding_model()

    # 1. 检索相关文档块
    chunks, scores = search_similar_chunks(q, n_results=5)

    if not chunks:
        return ChatResponse(
            answer="抱歉，知识库中没有找到与您问题相关的内容。请先上传相关文档。",
            refs=[],
            graph=None,
            conversation_id=conv_id or 0
        )

    # 2. 生成引用
    refs = [
        SourceReference(
            idx=i + 1,
            doc=chunk["doc_name"],
            section=f"Chunk {chunk['chunk_index']}",
            page=0,
            score=chunk["score"],
            text=chunk["text"][:500] + "..." if len(chunk["text"]) > 500 else chunk["text"]
        )
        for i, chunk in enumerate(chunks)
    ]

    # 3. 生成回答
    answer = await llm_extractor.generate_answer(q, chunks)

    # 4. 创建或获取对话
    conversation_id = conv_id
    if conversation_id is None:
        with get_db_cursor() as cursor:
            # 创建新对话
            cursor.execute(
                "INSERT INTO conversations (title) VALUES (?)",
                (q[:50],)
            )
            cursor.execute("SELECT last_insert_rowid() as id")
            conversation_id = cursor.fetchone()["id"]

    # 5. 生成局部图谱
    graph = generate_local_graph(chunks, query=q)

    # 6. 保存消息
    with get_db_cursor() as cursor:
        # 保存用户消息
        cursor.execute("""
            INSERT INTO messages (conversation_id, role, content)
            VALUES (?, 'user', ?)
        """, (conversation_id, q))

        # 保存助手消息（包含回答、引用和局部图谱）
        refs_json = json.dumps([{"idx": r.idx, "doc": r.doc, "section": r.section, "page": r.page, "score": r.score, "text": r.text} for r in refs])
        msg_data = {
            "answer": answer,
            "refs": refs_json,
            "graph": graph.model_dump() if graph else None
        }
        cursor.execute("""
            INSERT INTO messages (conversation_id, role, content)
            VALUES (?, 'assistant', ?)
        """, (conversation_id, json.dumps(msg_data)))

    return ChatResponse(
        answer=answer,
        refs=refs,
        graph=graph,
        conversation_id=conversation_id
    )


def generate_local_graph(chunks: List[dict], query: str = "") -> Optional[KGResponse]:
    """
    根据问题文本从知识图谱中查找相关节点及其一级邻居
    1. 从问题中提取关键词（去停用词）
    2. 在 kg_nodes 中匹配 label 或 aliases
    3. 返回匹配节点及其直接关联的边和节点
    """
    import re
    
    if not chunks and not query:
        return None

    # 停用词列表
    stopwords = {"的", "是", "在", "了", "和", "与", "或", "及", "为", "什么", "如何", "怎么", "哪", "什么", "哪个", "哪些", "吗", "呢", "吧", "啊"}
    
    # 简单分词 + 去停用词
    words = re.findall(r'[\w]+', query.lower())
    keywords = [w for w in words if w not in stopwords and len(w) > 1]
    
    if not keywords:
        keywords = [query.lower().strip()]

    with get_db_cursor() as cursor:
        # 构建 LIKE 条件
        conditions = " OR ".join(["label LIKE ? OR aliases LIKE ?" for _ in keywords])
        params = []
        for kw in keywords:
            params.extend([f"%{kw}%", f'%\"{kw}\"%'])
        
        cursor.execute(f"""
            SELECT id, label, aliases, type, description 
            FROM kg_nodes 
            WHERE {conditions}
            LIMIT 20
        """, params)
        matched_rows = cursor.fetchall()

        if not matched_rows:
            return None

        # 收集匹配的节点
        matched_nodes: List[KGNode] = []
        matched_ids = set()
        for row in matched_rows:
            aliases = json.loads(row["aliases"]) if row["aliases"] else []
            node = KGNode(
                id=row["id"],
                label=row["label"],
                aliases=aliases,
                type=row["type"] or "概念",
                description=row["description"] or ""
            )
            matched_nodes.append(node)
            matched_ids.add(row["id"])

        # 收集这些节点的一级邻居节点
        neighbor_ids = set()
        placeholders = ",".join(["?"] * len(matched_ids))
        cursor.execute(f"""
            SELECT source, target FROM kg_edges 
            WHERE source IN ({placeholders}) OR target IN ({placeholders})
        """, list(matched_ids) * 2)
        for row in cursor.fetchall():
            neighbor_ids.add(row["source"])
            neighbor_ids.add(row["target"])
        neighbor_ids -= matched_ids  # 排除已匹配的
        
        # 获取邻居节点详情
        if neighbor_ids:
            neighbor_placeholders = ",".join(["?"] * len(neighbor_ids))
            cursor.execute(f"""
                SELECT id, label, aliases, type, description 
                FROM kg_nodes 
                WHERE id IN ({neighbor_placeholders})
            """, list(neighbor_ids))
            for row in cursor.fetchall():
                aliases = json.loads(row["aliases"]) if row["aliases"] else []
                matched_nodes.append(KGNode(
                    id=row["id"],
                    label=row["label"],
                    aliases=aliases,
                    type=row["type"] or "概念",
                    description=row["description"] or ""
                ))

        # 收集所有相关边
        all_node_ids = matched_ids | neighbor_ids
        edge_placeholders = ",".join(["?"] * len(all_node_ids))
        cursor.execute(f"""
            SELECT source, target, label, confidence, evidence 
            FROM kg_edges 
            WHERE source IN ({edge_placeholders}) AND target IN ({edge_placeholders})
        """, list(all_node_ids) * 2)
        rows = cursor.fetchall()
        edges = [
            KGEdge(
                source=row["source"],
                target=row["target"],
                label=row["label"] or "相关",
                confidence=row["confidence"] or 0.8,
                evidence=row["evidence"] or ""
            )
            for row in rows
        ]

        if not matched_nodes:
            return None
        
        return KGResponse(nodes=matched_nodes, edges=edges)


@router.get("/conversations")
async def list_conversations():
    """
    获取对话历史列表
    """
    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT id, title, created_at FROM conversations
            ORDER BY created_at DESC
            LIMIT 50
        """)
        rows = cursor.fetchall()

        return [
            {
                "id": row["id"],
                "title": row["title"],
                "time": row["created_at"]
            }
            for row in rows
        ]


@router.get("/conversations/{conv_id}/messages")
async def get_conversation_messages(conv_id: int):
    """
    获取对话的消息列表
    """
    with get_db_cursor() as cursor:
        cursor.execute("""
            SELECT id, role, content, created_at FROM messages
            WHERE conversation_id = ?
            ORDER BY created_at ASC
        """, (conv_id,))
        rows = cursor.fetchall()

        messages_out = []
        for row in rows:
            msg = {
                "id": row["id"],
                "role": row["role"],
                "content": row["content"],
                "time": row["created_at"]
            }
            if row["role"] == "assistant":
                try:
                    parsed = json.loads(row["content"])
                    msg["content"] = parsed.get("answer", row["content"])
                    refs_str = parsed.get("refs", "[]")
                    msg["refs"] = json.loads(refs_str) if isinstance(refs_str, str) else refs_str
                    # 恢复局部图谱
                    graph_data = parsed.get("graph")
                    if graph_data:
                        msg["graph"] = graph_data
                except Exception:
                    msg["content"] = row["content"]
                    msg["refs"] = []
                    msg["graph"] = None
            messages_out.append(msg)
        return messages_out


@router.post("/conversations", response_model=dict)
async def create_conversation(title: str = Query(..., description="对话标题")):
    """
    创建新对话
    """
    with get_db_cursor() as cursor:
        cursor.execute("INSERT INTO conversations (title) VALUES (?)", (title,))
        cursor.execute("SELECT last_insert_rowid() as id")
        conv_id = cursor.fetchone()["id"]
        cursor.execute("SELECT id, title, created_at FROM conversations WHERE id = ?", (conv_id,))
        row = cursor.fetchone()
        return {
            "id": row["id"],
            "title": row["title"],
            "time": row["created_at"]
        }

@router.delete("/conversations/{conv_id}")
async def delete_conversation(conv_id: int):
    """
    删除对话
    """
    with get_db_cursor() as cursor:
        cursor.execute("DELETE FROM messages WHERE conversation_id = ?", (conv_id,))
        cursor.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))

    return {"message": "Conversation deleted"}
