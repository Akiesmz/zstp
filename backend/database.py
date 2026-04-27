"""
数据库初始化：SQLite + ChromaDB
"""
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Optional
import chromadb
from chromadb.config import Settings

from . import config


# ========== SQLite ==========
def get_db_connection(db_path: Optional[Path] = None) -> sqlite3.Connection:
    """获取 SQLite 数据库连接"""
    if db_path is None:
        db_path = config.SQLITE_DB_PATH
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


@contextmanager
def get_db_cursor():
    """上下文管理器：自动管理数据库连接和提交"""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        yield cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def init_sqlite():
    """初始化 SQLite 表结构"""
    with get_db_cursor() as cursor:
        # 文档表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                size INTEGER NOT NULL,
                file_path TEXT NOT NULL UNIQUE,
                status TEXT DEFAULT 'pending',
                chunks_count INTEGER DEFAULT 0,
                error_message TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # 确保 created_at 列存在（兼容旧数据库）
        try:
            cursor.execute("ALTER TABLE documents ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP")
        except Exception:
            pass  # 列已存在

        # 确保 progress 列存在（兼容旧数据库）
        try:
            cursor.execute("ALTER TABLE documents ADD COLUMN progress REAL DEFAULT 0.0")
        except Exception:
            pass  # 列已存在

        # 对话历史表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # 消息表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id)
            )
        """)

        # 知识图谱节点表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS kg_nodes (
                id TEXT PRIMARY KEY,
                label TEXT NOT NULL,
                aliases TEXT,  -- JSON 数组
                type TEXT NOT NULL,
                description TEXT,
                doc_id INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # 用户表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT,
                role TEXT,
                avatar TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # 系统配置表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS system_config (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                api_key TEXT,
                api_url TEXT,
                llm_model TEXT,
                chunk_size INTEGER DEFAULT 500,
                chunk_overlap INTEGER DEFAULT 50,
                embedding_model TEXT DEFAULT 'bge-m3',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # 插入默认配置（如果不存在）
        cursor.execute("SELECT id FROM system_config WHERE id = 1")
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO system_config (id, api_key, api_url, llm_model, chunk_size, chunk_overlap) VALUES (1, ?, ?, ?, ?, ?)",
                ("sk-d4d98f9eea534d238ca708453a149155", "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", "qwen3-32b", 500, 50)
            )

        # 知识图谱边表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS kg_edges (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source TEXT NOT NULL,
                target TEXT NOT NULL,
                label TEXT NOT NULL,
                confidence REAL DEFAULT 1.0,
                evidence TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (source) REFERENCES kg_nodes(id),
                FOREIGN KEY (target) REFERENCES kg_nodes(id)
            )
        """)


def update_document_progress(doc_id: int, progress: float):
    """更新文档处理进度"""
    with get_db_cursor() as cursor:
        cursor.execute(
            "UPDATE documents SET progress = ? WHERE id = ?",
            (progress, doc_id)
        )


# ========== ChromaDB ==========
class VectorStore:
    _instance: Optional["VectorStore"] = None
    _client: Optional[chromadb.PersistentClient] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def init(self, persist_path: Optional[str] = None):
        """初始化 ChromaDB 客户端"""
        if self._client is not None:
            return

        if persist_path is None:
            persist_path = str(config.CHROMA_DB_PATH)

        self._client = chromadb.PersistentClient(
            path=persist_path,
            settings=Settings(anonymized_telemetry=False)
        )

        # 创建集合（如果不存在）
        self._get_or_create_collection()

    def _get_or_create_collection(self, name: str = "document_chunks"):
        """获取或创建集合"""
        return self._client.get_or_create_collection(
            name=name,
            metadata={"description": "Document chunks for RAG"}
        )

    def add_chunks(self, chunks: list, doc_id: int, doc_name: str, embeddings: list):
        """添加文本块和向量到 ChromaDB"""
        collection = self._get_or_create_collection()

        # 生成 IDs
        ids = [f"doc_{doc_id}_chunk_{i}" for i in range(len(chunks))]

        # 添加元数据
        metadatas = [
            {"doc_id": doc_id, "doc_name": doc_name, "chunk_index": i}
            for i in range(len(chunks))
        ]

        collection.add(
            ids=ids,
            documents=chunks,
            embeddings=embeddings,
            metadatas=metadatas
        )

    def query(self, query_embedding: list, n_results: int = 5, doc_id: Optional[int] = None):
        """查询最相似的文本块"""
        collection = self._get_or_create_collection()

        where_filter = {"doc_id": doc_id} if doc_id else None

        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results,
            where=where_filter
        )

        return results

    def delete_doc_chunks(self, doc_id: int):
        """删除指定文档的所有块"""
        collection = self._get_or_create_collection()
        # 获取该文档的所有 chunk IDs
        result = collection.get(where={"doc_id": doc_id})
        if result["ids"]:
            collection.delete(ids=result["ids"])


# 全局向量存储实例
vector_store = VectorStore()


def init_chromadb():
    """初始化 ChromaDB"""
    vector_store.init(str(config.CHROMA_DB_PATH))
