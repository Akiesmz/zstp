"""
PDF 文本提取服务 - 使用 PyMuPDF
"""
import re
import logging
from pathlib import Path
from typing import List, Tuple, Optional
import fitz  # PyMuPDF

logger = logging.getLogger(__name__)


class PDFEncryptedError(Exception):
    """PDF 文件已加密，需要密码"""
    pass


def extract_text_from_pdf(pdf_path: Path, password: str = None) -> Tuple[List[str], List[dict]]:
    """
    从 PDF 中提取文本

    Args:
        pdf_path: PDF 文件路径
        password: PDF 密码（可选）

    Returns:
        Tuple of (pages_text, page_metadata)
        pages_text: 每页的纯文本列表
        page_metadata: 每页的元信息（含页码、段落位置等）

    Raises:
        PDFEncryptedError: PDF 已加密需要密码
    """
    logger.info(f"开始提取 PDF 文本: {pdf_path}")
    doc = fitz.open(str(pdf_path))

    # 尝试加密 PDF
    if doc.is_encrypted:
        if not password:
            doc.close()
            raise PDFEncryptedError("PDF 文件已加密，请提供密码")
        try:
            if doc.authenticate(password) == 0:
                doc.close()
                raise PDFEncryptedError("PDF 密码错误")
        except Exception:
            doc.close()
            raise PDFEncryptedError("PDF 密码错误")

    logger.info(f"PDF 共 {len(doc)} 页")

    pages_text = []
    page_metadata = []

    for page_num, page in enumerate(doc):
        # 提取文本
        text = page.get_text("text")

        # 清理文本
        text = clean_text(text)

        if text.strip():
            pages_text.append(text)
            page_metadata.append({
                "page_num": page_num + 1,
                "text": text,
                "char_count": len(text)
            })

    doc.close()
    logger.info(f"PDF 文本提取完成，有效页数: {len(pages_text)}")
    return pages_text, page_metadata


def extract_text_with_layout(pdf_path: Path, password: str = None) -> List[dict]:
    """
    保留布局信息的文本提取（用于大纲生成）
    返回结构化的文本块列表
    """
    doc = fitz.open(str(pdf_path))

    # 尝试加密 PDF
    if doc.is_encrypted:
        if not password:
            doc.close()
            raise PDFEncryptedError("PDF 文件已加密，请提供密码")
        try:
            if doc.authenticate(password) == 0:
                doc.close()
                raise PDFEncryptedError("PDF 密码错误")
        except Exception:
            doc.close()
            raise PDFEncryptedError("PDF 密码错误")
    blocks = []

    for page_num, page in enumerate(doc):
        # 获取带布局的文本块
        text_dict = page.get_text("dict")

        for block in text_dict.get("blocks", []):
            if block.get("type") == 0:  # 文本块
                block_text = ""
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        block_text += span.get("text", "")

                if block_text.strip():
                    # 判断是否为标题（根据字体大小和位置）
                    is_heading = False
                    for line in block.get("lines", []):
                        for span in line.get("spans", []):
                            font_size = span.get("size", 0)
                            if font_size > 12:  # 较大的字体可能是标题
                                is_heading = True
                                break

                    blocks.append({
                        "page": page_num + 1,
                        "text": block_text.strip(),
                        "is_heading": is_heading,
                        "bbox": block.get("bbox", [])
                    })

    doc.close()
    return blocks


def clean_text(text: str) -> str:
    """清理提取的文本"""
    # 移除多余的空白字符
    text = re.sub(r'\s+', ' ', text)

    # 移除特殊的连字符（PDF 提取常见问题）
    text = re.sub(r'-\s+', '', text)

    # 移除空行
    lines = [line.strip() for line in text.split('\n')]
    text = '\n'.join(line for line in lines if line)

    return text


class PDFPasswordError(Exception):
    """PDF 密码错误"""
    pass


def get_pdf_info(pdf_path: Path, password: str = None) -> dict:
    """获取 PDF 文件信息"""
    doc = fitz.open(str(pdf_path))
    try:
        encrypted = doc.is_encrypted
        if encrypted:
            if password:
                result = doc.authenticate(password)
                if result > 0:
                    encrypted = False  # password correct, document is now unlocked
                else:
                    # password wrong
                    raise PDFPasswordError("PDF 密码错误")
            # else: no password → encrypted stays True

        meta = doc.metadata
        info = {
            "pages": len(doc),
            "title": meta.get("title", "") if meta else "",
            "author": meta.get("author", "") if meta else "",
            "encrypted": encrypted,
        }
    finally:
        doc.close()
    return info
