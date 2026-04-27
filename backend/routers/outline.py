"""
文档大纲 API 路由
"""
from fastapi import APIRouter, HTTPException
from typing import List

from ..services.pdf_parser import extract_text_with_layout, clean_text
from ..models.schemas import OutlineResponse, OutlineSection

router = APIRouter(prefix="/api/outline", tags=["outline"])


@router.get("/{doc_id}", response_model=OutlineResponse)
async def get_document_outline(doc_id: int):
    """
    获取文档大纲
    """
    from ..database import get_db_cursor
    from pathlib import Path

    with get_db_cursor() as cursor:
        cursor.execute("SELECT id, name, file_path FROM documents WHERE id = ?", (doc_id,))
        row = cursor.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Document not found")

        doc_name = row["name"]
        file_path = Path(row["file_path"])

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Document file not found")

    # 提取带布局的文本
    blocks = extract_text_with_layout(file_path)

    # 生成大纲结构
    sections = build_outline(blocks)

    return OutlineResponse(
        doc_id=doc_id,
        doc_name=doc_name,
        sections=sections
    )


def build_outline(blocks: List[dict]) -> List[OutlineSection]:
    """
    根据文本块构建大纲结构
    """
    sections = []
    current_section = None
    section_id = 0

    for block in blocks:
        text = block["text"]
        is_heading = block["is_heading"]

        if is_heading and len(text) < 100:  # 标题通常较短
            # 创建新章节
            section_id += 1
            current_section = OutlineSection(
                id=f"s{section_id}",
                title=text,
                sub=[]
            )
            sections.append(current_section)
        elif current_section:
            # 添加到当前章节的子项
            if len(text) > 20:  # 过滤太短的文本
                current_section.sub.append(text[:80] + "..." if len(text) > 80 else text)

    # 如果没有识别到标题，创建一个默认章节
    if not sections:
        sections.append(OutlineSection(
            id="s1",
            title="文档内容",
            sub=[block["text"][:100] for block in blocks[:10] if len(block["text"]) > 20]
        ))

    return sections
