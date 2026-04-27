"""
文档管理 API 路由
"""
import os
import shutil
import asyncio
import logging
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks, Query
from fastapi.responses import JSONResponse

from ..database import get_db_cursor, init_chromadb
from ..services.pdf_parser import extract_text_from_pdf, get_pdf_info, PDFEncryptedError, PDFPasswordError
from ..services.chunking import chunk_text
from ..services.vector_store import add_document_chunks, delete_document_vectors
from ..services.graph_builder import clear_document_graph
from ..services.embedding import init_embedding_model
from ..models.schemas import DocumentResponse, DocumentStatus

router = APIRouter(prefix="/api/documents", tags=["documents"])

# 配置日志
logger = logging.getLogger(__name__)

# 上传目录
UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)


async def process_document(doc_id: int, file_path: Path, file_name: str, password: str = None):
    """
    后台处理文档：提取文本、分块、向量化
    """
    from ..database import init_sqlite, update_document_progress
    from ..services.llm_extractor import llm_extractor
    from ..services.graph_builder import save_extraction_result, clear_document_graph

    logger.info(f"[Doc {doc_id}] 开始处理文档: {file_name}")

    try:
        # 更新状态为处理中
        with get_db_cursor() as cursor:
            cursor.execute(
                "UPDATE documents SET status = 'processing' WHERE id = ?",
                (doc_id,)
            )
        update_document_progress(doc_id, 0.05)
        logger.info(f"[Doc {doc_id}] 状态更新为 processing")

        # 0. 清除旧数据（如果存在）
        clear_document_graph(doc_id)
        update_document_progress(doc_id, 0.08)
        logger.info(f"[Doc {doc_id}] 旧图谱数据已清除")

        # 1. 提取 PDF 文本
        logger.info(f"[Doc {doc_id}] 开始提取 PDF 文本...")
        pages_text, page_metadata = extract_text_from_pdf(file_path, password)
        update_document_progress(doc_id, 0.15)
        logger.info(f"[Doc {doc_id}] PDF 文本提取完成，共 {len(pages_text)} 页")

        if not pages_text:
            raise ValueError("PDF contains no extractable text")

        # 2. 文本分块
        logger.info(f"[Doc {doc_id}] 开始文本分块...")
        chunks = chunk_text(pages_text)
        update_document_progress(doc_id, 0.20)
        logger.info(f"[Doc {doc_id}] 文本分块完成，共 {len(chunks)} 个块")

        # 3. 初始化模型
        logger.info(f"[Doc {doc_id}] 初始化嵌入模型...")
        init_embedding_model()
        update_document_progress(doc_id, 0.25)
        logger.info(f"[Doc {doc_id}] 嵌入模型初始化完成")

        # 4. 向量化存储
        logger.info(f"[Doc {doc_id}] 开始向量化存储...")
        add_document_chunks(doc_id, file_name, chunks)
        update_document_progress(doc_id, 0.40)
        logger.info(f"[Doc {doc_id}] 向量化存储完成")

        # 5. LLM 知识抽取
        logger.info(f"[Doc {doc_id}] 开始 LLM 知识抽取...")
        total_chunks = len(chunks)
        extracted_nodes = 0
        extracted_edges = 0
        for i, chunk in enumerate(chunks):
            try:
                result = await llm_extractor.extract_knowledge_graph(chunk["text"])
                if result.nodes and result.edges:
                    save_extraction_result(doc_id, result)
                    extracted_nodes += len(result.nodes)
                    extracted_edges += len(result.edges)
                    logger.info(f"[Doc {doc_id}] Chunk {i+1}/{total_chunks} 抽取完成: {len(result.nodes)} 节点, {len(result.edges)} 边")
            except Exception as e:
                logger.warning(f"[Doc {doc_id}] Chunk {i+1} 抽取失败: {e}")
            # 更新进度 40% - 90%
            update_document_progress(doc_id, 0.40 + 0.50 * (i + 1) / total_chunks)

        # 6. 更新数据库状态
        with get_db_cursor() as cursor:
            cursor.execute(
                "UPDATE documents SET status = 'ready', chunks_count = ?, progress = 1.0 WHERE id = ?",
                (len(chunks), doc_id)
            )
        logger.info(f"[Doc {doc_id}] 状态更新为 ready，chunks_count = {len(chunks)}")

        logger.info(f"[Doc {doc_id}] 文档处理成功完成: {file_name}")

    except Exception as e:
        # 更新状态为错误
        with get_db_cursor() as cursor:
            cursor.execute(
                "UPDATE documents SET status = 'error', error_message = ? WHERE id = ?",
                (str(e), doc_id)
            )
        logger.error(f"[Doc {doc_id}] 文档处理失败: {file_name}, 错误: {e}")


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: Optional[str] = None
):
    """
    上传 PDF 文档
    """
    # 检查文件类型
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    # 保存文件
    file_path = UPLOAD_DIR / file.filename

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {e}")

    # 获取文件大小
    file_size = os.path.getsize(file_path)

    # 先检测 PDF 是否加密（通过 get_pdf_info）
    encrypted_detected = False
    try:
        pdf_info = get_pdf_info(file_path, password)
        encrypted_detected = pdf_info.get("encrypted", False)
    except PDFPasswordError:
        # 密码错误，清理文件并返回 403
        if os.path.exists(file_path):
            os.remove(file_path)
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=403,
            content={"detail": "PDF_PASSWORD_ERROR"}
        )
    except Exception as e:
        # 清理文件
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Failed to read PDF: {e}")

    if encrypted_detected and not password:
        # 不要删除文件！保存到 DB，等用户输入密码后重试
        with get_db_cursor() as cursor:
            cursor.execute("SELECT id, created_at FROM documents WHERE file_path = ?", (str(file_path),))
            existing = cursor.fetchone()
            if existing:
                doc_id = existing["id"]
                created_at = existing["created_at"]
                cursor.execute(
                    "UPDATE documents SET name = ?, size = ?, status = 'error', error_message = 'PDF_ENCRYPTED' WHERE id = ?",
                    (file.filename, file_size, doc_id)
                )
            else:
                cursor.execute("""
                    INSERT INTO documents (name, size, file_path, status, error_message)
                    VALUES (?, ?, ?, 'error', 'PDF_ENCRYPTED')
                """, (file.filename, file_size, str(file_path)))
                doc_id = cursor.lastrowid
                cursor.execute("SELECT created_at FROM documents WHERE id = ?", (doc_id,))
                created_at = cursor.fetchone()["created_at"]
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=403,
            content={"detail": "PDF_ENCRYPTED", "doc_id": doc_id}
        )

    # 保存到数据库
    try:
        with get_db_cursor() as cursor:
            # 检查文件是否已存在
            cursor.execute("SELECT id, created_at FROM documents WHERE file_path = ?", (str(file_path),))
            existing = cursor.fetchone()

            if existing:
                # 文件已存在，更新大小和状态
                doc_id = existing["id"]
                created_at = existing["created_at"]
                cursor.execute("""
                    UPDATE documents SET name = ?, size = ?, status = 'pending', chunks_count = 0
                    WHERE id = ?
                """, (file.filename, file_size, doc_id))
            else:
                # 新文件，插入记录
                cursor.execute("""
                    INSERT INTO documents (name, size, file_path, status)
                    VALUES (?, ?, ?, 'pending')
                """, (file.filename, file_size, str(file_path)))

                doc_id = cursor.lastrowid

                # 获取插入的记录的 created_at
                cursor.execute("SELECT created_at FROM documents WHERE id = ?", (doc_id,))
                row = cursor.fetchone()
                created_at = row["created_at"]

    except Exception as e:
        import traceback
        traceback.print_exc()
        # 清理文件
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Database error: {e}")

    # 后台处理文档
    background_tasks.add_task(process_document, doc_id, file_path, file.filename, password)

    return DocumentResponse(
        id=doc_id,
        name=file.filename,
        size=file_size,
        file_path=str(file_path),
        status="pending",
        chunks_count=0,
        progress=0.0,
        created_at=created_at
    )


@router.post("/retry/{doc_id}", response_model=DocumentResponse)
async def retry_document(
    doc_id: int,
    background_tasks: BackgroundTasks,
    password: str = Query(..., description="PDF 密码")
):
    """
    使用密码重新处理加密 PDF 文档
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
        row = cursor.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Document not found")

        file_path = Path(row["file_path"])
        file_name = row["name"]

    # 更新状态为 pending
    with get_db_cursor() as cursor:
        cursor.execute("""
            UPDATE documents SET status = 'pending', progress = 0, error_message = NULL
            WHERE id = ?
        """, (doc_id,))

    # 后台重新处理文档
    background_tasks.add_task(process_document, doc_id, file_path, file_name, password)

    # 获取最新数据
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
        row = cursor.fetchone()

    return DocumentResponse(
        id=row["id"],
        name=row["name"],
        size=row["size"],
        file_path=row["file_path"],
        status=row["status"],
        chunks_count=row["chunks_count"],
        progress=row["progress"],
        created_at=row["created_at"]
    )


@router.get("", response_model=List[DocumentResponse])
async def list_documents():
    """
    获取所有文档列表
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM documents ORDER BY created_at DESC")
        rows = cursor.fetchall()

        docs = []
        for row in rows:
            # 获取进度（从数据库读取，或根据状态计算）
            db_progress = row["progress"] if "progress" in row.keys() else None
            if db_progress is not None and row["status"] != "ready":
                progress = db_progress
            elif row["status"] == "ready":
                progress = 1.0
            elif row["status"] == "error":
                progress = 0.0
            else:
                progress = 0.0
            docs.append(DocumentResponse(
                id=row["id"],
                name=row["name"],
                size=row["size"],
                file_path=row["file_path"],
                status=row["status"],
                chunks_count=row["chunks_count"],
                progress=progress,
                created_at=row["created_at"]
            ))
        return docs


@router.get("/{doc_id}/status", response_model=DocumentStatus)
async def get_document_status(doc_id: int):
    """
    获取文档处理状态
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
        row = cursor.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Document not found")

        # 获取进度（从数据库读取，或根据状态计算）
        db_progress = row["progress"] if "progress" in row.keys() else None
        if db_progress is not None and row["status"] != "ready":
            progress = db_progress
        elif row["status"] == "ready":
            progress = 1.0
        else:
            progress = 0.0

        return DocumentStatus(
            id=row["id"],
            status=row["status"],
            progress=progress,
            chunks_count=row["chunks_count"],
            error_message=row["error_message"]
        )


@router.delete("/{doc_id}")
async def delete_document(doc_id: int):
    """
    删除文档
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT file_path FROM documents WHERE id = ?", (doc_id,))
        row = cursor.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Document not found")

        # 删除文件
        file_path = Path(row["file_path"])
        if file_path.exists():
            os.remove(file_path)

        # 删除向量
        delete_document_vectors(doc_id)

        # 删除知识图谱
        clear_document_graph(doc_id)

        # 删除数据库记录
        cursor.execute("DELETE FROM documents WHERE id = ?", (doc_id,))

    return {"message": "Document deleted successfully"}


@router.get("/{doc_id}/chunks")
async def get_document_chunks(doc_id: int):
    """
    获取文档的分块信息
    """
    from ..database import vector_store

    try:
        results = vector_store._get_or_create_collection().get(
            where={"doc_id": doc_id}
        )

        chunks = []
        for i, doc in enumerate(results.get("documents", [])):
            metadata = results.get("metadatas", [])[i] if results.get("metadatas") else {}
            chunks.append({
                "index": metadata.get("chunk_index", i),
                "text": doc,
                "doc_name": metadata.get("doc_name", "")
            })

        return {"chunks": chunks}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
