"""
配置管理
"""
import os
from pathlib import Path

# 项目根目录
BASE_DIR = Path(__file__).resolve().parent.parent

# 模型路径
MODEL_DIR = BASE_DIR / "model"
BGE_MODEL_PATH = MODEL_DIR / "bge-m3"

# 数据目录
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)

# ChromaDB 持久化路径
CHROMA_DB_PATH = DATA_DIR / "chroma_db"

# SQLite 数据库路径
SQLITE_DB_PATH = DATA_DIR / "zstp.db"

# 阿里云 DashScope API
DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "sk-d4d98f9eea534d238ca708453a149155")
DASHSCOPE_API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"

# LLM 模型配置
LLM_MODEL = "qwen3-32b"  # 通义千问 plus 模型

# PDF 处理配置
CHUNK_SIZE = 500  # 分块大小（字符数）
CHUNK_OVERLAP = 50  # 分块重叠大小

# 向量化配置
EMBEDDING_MODEL_NAME = "bge-m3"
EMBEDDING_DIM = 1024  # BGE-M3 输出维度
