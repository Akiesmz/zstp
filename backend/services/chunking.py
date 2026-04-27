"""
文本分块服务 - 基于语义的分块策略
"""
import re
import logging
from typing import List, Tuple
from .. import config

logger = logging.getLogger(__name__)


def clean_text(text: str) -> str:
    """
    清洗文本，去除噪声内容

    Args:
        text: 原始文本

    Returns:
        清洗后的文本
    """
    if not text:
        return ""

    # 去除连续空白字符
    text = re.sub(r'[ \t]+', ' ', text)

    # 去除 figure/表格引用（如 Figure 1, 图 1.2, Table 3.1）
    text = re.sub(r'(?:Figure|Fig\.?|图)\s*\d+[\.\d]*(?:\s*[-–]\s*\S+)?', '', text, flags=re.IGNORECASE)
    text = re.sub(r'(?:Table|表)\s*\d+[\.\d]*', '', text, flags=re.IGNORECASE)

    # 去除页眉页脚常见格式（如 "Chapter 1 | 1" 或页码）
    text = re.sub(r'^[\d]+\s*$', '', text, flags=re.MULTILINE)  # 单独一行的页码
    text = re.sub(r'\b\d+\s*(?:page|pages|p\.?)\b', '', text, flags=re.IGNORECASE)

    # 去除 email 和 URL
    text = re.sub(r'https?://\S+', '', text)
    text = re.sub(r'\S+@\S+\.\S+', '', text)

    # 去除代码片段标识（如 ```python ... ```）
    text = re.sub(r'```[\s\S]*?```', '', text)

    # 去除多余空行（保留段落分隔）
    text = re.sub(r'\n{3,}', '\n\n', text)

    # 去除首尾空白
    text = text.strip()

    return text


def chunk_text(pages_text: List[str], chunk_size: int = None, overlap: int = None) -> List[dict]:
    """
    将 PDF 文本分块

    Args:
        pages_text: PDF 每页的文本列表
        chunk_size: 每个块的目标大小（字符数）
        overlap: 块之间的重叠大小

    Returns:
        List of chunk dicts: [{"text": str, "page_start": int, "page_end": int, "chunk_index": int}]
    """
    if chunk_size is None:
        chunk_size = config.CHUNK_SIZE
    if overlap is None:
        overlap = config.CHUNK_OVERLAP

    logger.info(f"开始文本分块，chunk_size={chunk_size}, overlap={overlap}, 总页数={len(pages_text)}")

    all_chunks = []
    chunk_index = 0

    for page_num, page_text in enumerate(pages_text):
        # 清洗文本
        page_text = clean_text(page_text)
        if not page_text:
            continue

        # 先按段落分割
        paragraphs = split_into_paragraphs(page_text)
        logger.debug(f"第 {page_num+1} 页分割为 {len(paragraphs)} 个段落")

        current_chunk = ""
        current_page_start = page_num + 1

        for para in paragraphs:
            para = para.strip()
            if not para:
                continue

            # 如果当前段落加上现有内容超过 chunk_size
            if len(current_chunk) + len(para) + 1 > chunk_size:
                # 保存当前块
                if current_chunk:
                    all_chunks.append({
                        "text": current_chunk.strip(),
                        "page_start": current_page_start,
                        "page_end": page_num + 1,
                        "chunk_index": chunk_index
                    })
                    chunk_index += 1

                # 开始新块，保留 overlap 的内容
                if overlap > 0 and len(current_chunk) > overlap:
                    current_chunk = current_chunk[-overlap:] + " " + para
                else:
                    current_chunk = para
                current_page_start = page_num + 1

                # 如果单个段落仍然超过 chunk_size，强制分割
                while len(current_chunk) > chunk_size:
                    all_chunks.append({
                        "text": current_chunk[:chunk_size].strip(),
                        "page_start": current_page_start,
                        "page_end": page_num + 1,
                        "chunk_index": chunk_index
                    })
                    chunk_index += 1
                    current_chunk = current_chunk[chunk_size-overlap:] if overlap > 0 else current_chunk[chunk_size:]
            else:
                if current_chunk:
                    current_chunk += "\n" + para
                else:
                    current_chunk = para

        # 处理最后一个块
        if current_chunk.strip():
            all_chunks.append({
                "text": current_chunk.strip(),
                "page_start": current_page_start,
                "page_end": page_num + 1,
                "chunk_index": chunk_index
            })
            chunk_index += 1

    logger.info(f"文本分块完成，共生成 {len(all_chunks)} 个块")
    return all_chunks


def split_into_paragraphs(text: str) -> List[str]:
    """
    将文本分割成段落
    使用多种分割符：换行、双换行、编号等
    """
    # 按双换行分割（段落之间）
    parts = re.split(r'\n\s*\n', text)

    paragraphs = []
    for part in parts:
        part = part.strip()
        if not part:
            continue

        # 检查是否包含列表项或编号段落
        lines = part.split('\n')
        for line in lines:
            line = line.strip()
            if line:
                paragraphs.append(line)

    return paragraphs


def chunk_by_sentences(text: str, max_sentences: int = 5) -> List[str]:
    """
    按句子数分块（备用策略）
    """
    # 简单的句子分割
    sentences = re.split(r'([。！？.!?])', text)

    chunks = []
    current_chunk = ""

    for i in range(0, len(sentences) - 1, 2):
        sentence = sentences[i] + sentences[i + 1]
        if len(current_chunk) + len(sentence) <= config.CHUNK_SIZE:
            current_chunk += sentence
        else:
            if current_chunk:
                chunks.append(current_chunk)
            current_chunk = sentence

    if current_chunk:
        chunks.append(current_chunk)

    return chunks
