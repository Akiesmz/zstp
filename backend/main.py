"""
FastAPI 应用入口
"""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)

from .database import init_sqlite, init_chromadb
from .services.embedding import init_embedding_model
from .routers import documents, chat, knowledge, outline, user, system


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    应用启动和关闭时的处理
    """
    logger = logging.getLogger(__name__)

    # 启动时
    logger.info("初始化数据库...")
    init_sqlite()
    init_chromadb()
    logger.info("数据库初始化完成")

    # 预加载 embedding 模型（可选，延迟加载也可以）
    # init_embedding_model()

    yield

    # 关闭时
    logger.info("应用关闭...")


app = FastAPI(
    title="知识图谱问答助手 API",
    description="基于 RAG 和知识图谱的智能问答系统",
    version="1.0.0",
    lifespan=lifespan
)

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 生产环境应该限制
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(knowledge.router)
app.include_router(outline.router)
app.include_router(user.router)
app.include_router(system.router)


@app.get("/")
async def root():
    return {
        "message": "知识图谱问答助手 API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
