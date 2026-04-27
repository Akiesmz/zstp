"""
Pydantic 数据模型
"""
from typing import Optional, List, Any
from pydantic import BaseModel
from datetime import datetime


# ========== 文档相关 ==========
class DocumentBase(BaseModel):
    name: str
    size: int
    file_path: str


class DocumentCreate(DocumentBase):
    pass


class DocumentResponse(DocumentBase):
    id: int
    status: str  # "pending" | "processing" | "ready" | "error"
    chunks_count: int = 0
    progress: float = 0.0  # 0.0 - 1.0
    created_at: datetime

    class Config:
        from_attributes = True


class DocumentStatus(BaseModel):
    id: int
    status: str
    progress: float = 0.0  # 0.0 - 1.0
    chunks_count: int = 0
    error_message: Optional[str] = None


# ========== 知识图谱相关 ==========
class KGNode(BaseModel):
    id: str
    label: str
    aliases: List[str] = []
    type: str  # Concept, Model, Algorithm, etc.
    description: str = ""
    doc_id: Optional[int] = None


class KGEdge(BaseModel):
    source: str
    target: str
    label: str
    confidence: float = 1.0
    evidence: str = ""


class KGResponse(BaseModel):
    nodes: List[KGNode] = []
    edges: List[KGEdge] = []


class KGExtractionResult(BaseModel):
    reasoning_step: str
    nodes: List[KGNode]
    edges: List[KGEdge]


# ========== Chat / 问答相关 ==========
class SourceReference(BaseModel):
    idx: int
    doc: str
    section: str
    page: int
    score: float
    text: str


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str
    time: str
    refs: Optional[List[SourceReference]] = None
    graph: Optional[KGResponse] = None


class ChatRequest(BaseModel):
    question: str
    conversation_id: Optional[int] = None


class ChatResponse(BaseModel):
    answer: str
    refs: List[SourceReference] = []
    graph: Optional[KGResponse] = None
    conversation_id: int


# ========== 大纲相关 ==========
class OutlineSection(BaseModel):
    id: str
    title: str
    sub: List[str] = []


class OutlineResponse(BaseModel):
    doc_id: int
    doc_name: str
    sections: List[OutlineSection] = []
