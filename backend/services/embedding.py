"""
向量化服务 - 使用 BGE-M3 模型
"""
import torch
import logging
from sentence_transformers import SentenceTransformer
from typing import List, Optional
import numpy as np

from .. import config

logger = logging.getLogger(__name__)


class EmbeddingService:
    _instance: Optional["EmbeddingService"] = None
    _model: Optional[SentenceTransformer] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def init(self, model_path: Optional[str] = None):
        """初始化 BGE-M3 模型"""
        if self._model is not None:
            return

        if self._model is None:
            model_path = str(config.BGE_MODEL_PATH)

        logger.info(f"开始加载 BGE-M3 模型: {model_path}")

        self._model = SentenceTransformer(
            model_path,
            device="cuda" if torch.cuda.is_available() else "cpu"
        )

        # 设置模型为评估模式
        self._model.eval()

        logger.info(f"BGE-M3 模型加载完成，设备: {'cuda' if torch.cuda.is_available() else 'cpu'}")

    def encode(self, texts: List[str], normalize: bool = True) -> np.ndarray:
        """
        将文本编码为向量

        Args:
            texts: 文本列表
            normalize: 是否 L2 归一化

        Returns:
            numpy array of embeddings
        """
        if self._model is None:
            self.init()

        embeddings = self._model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=normalize,
            show_progress_bar=False
        )

        return embeddings

    def encode_single(self, text: str, normalize: bool = True) -> np.ndarray:
        """编码单个文本"""
        return self.encode([text], normalize=normalize)[0]

    def get_embedding_dim(self) -> int:
        """获取嵌入向量的维度"""
        if self._model is None:
            self.init()

        # BGE-M3 的输出维度是 1024
        return config.EMBEDDING_DIM


# 全局实例
embedding_service = EmbeddingService()


def init_embedding_model(model_path: Optional[str] = None):
    """初始化向量化模型"""
    embedding_service.init(model_path)
