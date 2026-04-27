"""
知识图谱构建服务
"""
import json
import uuid
from typing import List, Optional
from datetime import datetime

from ..database import get_db_cursor
from ..models.schemas import KGNode, KGEdge, KGResponse


def save_extraction_result(doc_id: int, extraction_result):
    """
    保存知识抽取结果到数据库（基于 label 的全局去重 + 边融合）

    核心逻辑:
    1. 基于 label 全局去重，选择别名最丰富的节点作为主节点
    2. 同一 label 的所有边都迁移到主节点
    3. 删除被合并且无边的孤立节点

    Args:
        doc_id: 文档 ID
        extraction_result: KGExtractionResult 对象
    """
    if not extraction_result.nodes and not extraction_result.edges:
        return

    with get_db_cursor() as cursor:
        # ========== Step 1: 建立 label -> 主节点映射（全局） ==========
        cursor.execute("SELECT id, label, aliases, type, description FROM kg_nodes")
        label_to_master = {}  # label -> {"id": 主节点ID, "aliases": [...], "row": row}

        for row in cursor.fetchall():
            label = row["label"]
            aliases = json.loads(row["aliases"]) if row["aliases"] else []

            if label not in label_to_master:
                label_to_master[label] = {"id": row["id"], "aliases": aliases, "row": row}
            else:
                # 选择别名最丰富的作为主节点
                existing_aliases = label_to_master[label]["aliases"]
                if len(aliases) > len(existing_aliases):
                    label_to_master[label] = {"id": row["id"], "aliases": aliases, "row": row}

        # ========== Step 2: 建立 ID 映射（用于边迁移） ==========
        # 旧ID -> 主节点ID（当 label 合并时，多个旧ID映射到同一主节点ID）
        id_mapping = {}  # 将在 Step 3 中填充

        # ========== Step 3: 处理新节点 ==========
        new_node_ids = set()  # 本次新增的节点ID

        for node in extraction_result.nodes:
            if node.label in label_to_master:
                # label 已存在，合并到主节点
                master = label_to_master[node.label]
                master_id = master["id"]

                # 合并别名（取并集）
                merged_aliases = list(set(master["aliases"]) | set(node.aliases))
                if len(merged_aliases) > len(master["aliases"]):
                    cursor.execute(
                        "UPDATE kg_nodes SET aliases = ? WHERE id = ?",
                        (json.dumps(merged_aliases, ensure_ascii=False), master_id)
                    )
                    master["aliases"] = merged_aliases

                # 合并描述（如果主节点描述为空但新节点有内容）
                if not master["row"]["description"] and node.description:
                    cursor.execute(
                        "UPDATE kg_nodes SET description = ? WHERE id = ?",
                        (node.description, master_id)
                    )
                    master["row"]["description"] = node.description

                id_mapping[node.id] = master_id
            else:
                # 新 label，插入节点（它将成为自己的主节点）
                # 检查 node.id 是否已存在，若存在则生成新 ID
                cursor.execute("SELECT id FROM kg_nodes WHERE id = ?", (node.id,))
                if cursor.fetchone():
                    new_id = str(uuid.uuid4())
                else:
                    new_id = node.id
                cursor.execute("""
                    INSERT INTO kg_nodes (id, label, aliases, type, description, doc_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    new_id,
                    node.label,
                    json.dumps(node.aliases, ensure_ascii=False),
                    node.type,
                    node.description,
                    doc_id
                ))
                label_to_master[node.label] = {
                    "id": new_id,
                    "aliases": node.aliases,
                    "row": {"id": new_id, "label": node.label, "description": node.description}
                }
                id_mapping[node.id] = new_id
                new_node_ids.add(new_id)

        # ========== Step 4: 处理边（迁移到主节点 ID + 去重） ==========
        cursor.execute("SELECT source, target, label FROM kg_edges")
        existing_edges = set((row["source"], row["target"], row["label"]) for row in cursor.fetchall())

        # 同时收集本批次新边涉及的节点，用于后续判断孤立节点
        involved_node_ids = set()

        for edge in extraction_result.edges:
            involved_node_ids.add(edge.source)
            involved_node_ids.add(edge.target)

            # 映射到主节点 ID
            new_source = id_mapping.get(edge.source, edge.source)
            new_target = id_mapping.get(edge.target, edge.target)

            edge_key = (new_source, new_target, edge.label)
            if edge_key not in existing_edges:
                cursor.execute("""
                    INSERT INTO kg_edges (source, target, label, confidence, evidence)
                    VALUES (?, ?, ?, ?, ?)
                """, (
                    new_source,
                    new_target,
                    edge.label,
                    edge.confidence,
                    edge.evidence
                ))
                existing_edges.add(edge_key)

        # ========== Step 5: 删除被合并的孤立节点 ==========
        # 找出所有被合并（ID 发生变化）且现在无边的节点
        merged_ids = {old_id for old_id in id_mapping if id_mapping[old_id] != old_id}
        if merged_ids:
            for old_id in merged_ids:
                master_id = id_mapping[old_id]
                # 检查旧ID是否还被任何边引用
                cursor.execute(
                    "SELECT COUNT(*) as cnt FROM kg_edges WHERE source = ? OR target = ?",
                    (old_id, old_id)
                )
                row = cursor.fetchone()
                if row["cnt"] == 0:
                    # 无边引用，删除孤立节点
                    cursor.execute("DELETE FROM kg_nodes WHERE id = ?", (old_id,))


def get_full_knowledge_graph() -> KGResponse:
    """
    获取完整的知识图谱

    Returns:
        KGResponse 包含所有节点和边
    """
    with get_db_cursor() as cursor:
        # 获取所有节点
        cursor.execute("SELECT * FROM kg_nodes")
        rows = cursor.fetchall()

        nodes = []
        for row in rows:
            nodes.append(KGNode(
                id=row["id"],
                label=row["label"],
                aliases=json.loads(row["aliases"]) if row["aliases"] else [],
                type=row["type"],
                description=row["description"] or "",
                doc_id=row["doc_id"] if "doc_id" in row.keys() else None
            ))

        # 获取所有边
        cursor.execute("SELECT * FROM kg_edges")
        rows = cursor.fetchall()

        edges = []
        for row in rows:
            edges.append(KGEdge(
                source=row["source"],
                target=row["target"],
                label=row["label"],
                confidence=row["confidence"],
                evidence=row["evidence"] or ""
            ))

        return KGResponse(nodes=nodes, edges=edges)


def get_document_knowledge_graph(doc_id: int) -> KGResponse:
    """
    获取指定文档的知识图谱

    Args:
        doc_id: 文档 ID

    Returns:
        KGResponse
    """
    with get_db_cursor() as cursor:
        # 获取该文档的节点
        cursor.execute("SELECT * FROM kg_nodes WHERE doc_id = ?", (doc_id,))
        rows = cursor.fetchall()

        nodes = []
        node_ids = set()
        for row in rows:
            node_ids.add(row["id"])
            nodes.append(KGNode(
                id=row["id"],
                label=row["label"],
                aliases=json.loads(row["aliases"]) if row["aliases"] else [],
                type=row["type"],
                description=row["description"] or "",
                doc_id=row["doc_id"] if "doc_id" in row.keys() else None
            ))

        # 获取与这些节点相关的边
        if node_ids:
            placeholders = ",".join("?" * len(node_ids))
            cursor.execute(f"""
                SELECT * FROM kg_edges
                WHERE source IN ({placeholders}) OR target IN ({placeholders})
            """, list(node_ids) * 2)

            rows = cursor.fetchall()
            edges = []
            for row in rows:
                edges.append(KGEdge(
                    source=row["source"],
                    target=row["target"],
                    label=row["label"],
                    confidence=row["confidence"],
                    evidence=row["evidence"] or ""
                ))
        else:
            edges = []

        return KGResponse(nodes=nodes, edges=edges)


def get_node_details(node_id: str) -> Optional[KGNode]:
    """
    获取节点详情

    Args:
        node_id: 节点 ID

    Returns:
        KGNode 或 None
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM kg_nodes WHERE id = ?", (node_id,))
        row = cursor.fetchone()

        if row:
            return KGNode(
                id=row["id"],
                label=row["label"],
                aliases=json.loads(row["aliases"]) if row["aliases"] else [],
                type=row["type"],
                description=row["description"] or "",
                doc_id=row["doc_id"] if "doc_id" in row.keys() else None
            )

        return None


def get_connected_nodes(node_id: str) -> List[dict]:
    """
    获取与指定节点相连的所有节点及其关系

    Args:
        node_id: 节点 ID

    Returns:
        List of connected nodes with edge info
    """
    with get_db_cursor() as cursor:
        # 获取出边（该节点作为 source）
        cursor.execute("""
            SELECT e.*, n.label as target_label, n.type as target_type
            FROM kg_edges e
            JOIN kg_nodes n ON e.target = n.id
            WHERE e.source = ?
        """, (node_id,))
        outgoing = cursor.fetchall()

        # 获取入边（该节点作为 target）
        cursor.execute("""
            SELECT e.*, n.label as source_label, n.type as source_type
            FROM kg_edges e
            JOIN kg_nodes n ON e.source = n.id
            WHERE e.target = ?
        """, (node_id,))
        incoming = cursor.fetchall()

        connected = []

        for row in outgoing:
            connected.append({
                "node_id": row["target"],
                "node_label": row["target_label"],
                "node_type": row["target_type"],
                "relation": row["label"],
                "direction": "outgoing",
                "confidence": row["confidence"]
            })

        for row in incoming:
            connected.append({
                "node_id": row["source"],
                "node_label": row["source_label"],
                "node_type": row["source_type"],
                "relation": row["label"],
                "direction": "incoming",
                "confidence": row["confidence"]
            })

        return connected


def clear_document_graph(doc_id: int):
    """
    清除指定文档的知识图谱数据

    Args:
        doc_id: 文档 ID
    """
    with get_db_cursor() as cursor:
        # 获取该文档的所有节点
        cursor.execute("SELECT id FROM kg_nodes WHERE doc_id = ?", (doc_id,))
        nodes = cursor.fetchall()
        node_ids = [row["id"] for row in nodes]

        # 删除相关边
        if node_ids:
            placeholders = ",".join("?" * len(node_ids))
            cursor.execute(f"DELETE FROM kg_edges WHERE source IN ({placeholders}) OR target IN ({placeholders})", node_ids * 2)

        # 删除节点
        cursor.execute("DELETE FROM kg_nodes WHERE doc_id = ?", (doc_id,))
