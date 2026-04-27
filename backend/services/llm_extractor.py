"""
LLM 知识抽取服务 - 通义千问 (DashScope API)
"""
import json
import re
import logging
import httpx
from typing import List, Optional
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

from .. import config
from ..models.schemas import KGExtractionResult, KGNode, KGEdge

logger = logging.getLogger(__name__)


class LLMExtractor:
    _instance: Optional["LLMExtractor"] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        self.api_key = config.DASHSCOPE_API_KEY
        self.api_url = config.DASHSCOPE_API_URL
        self.model = config.LLM_MODEL

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=2, min=5, max=30),
        retry=retry_if_exception_type(httpx.TimeoutException)
    )
    async def extract_knowledge_graph(self, text: str, prompt_template: str = None) -> KGExtractionResult:
        """
        从文本中抽取知识图谱

        Args:
            text: 输入文本
            prompt_template: 可选的提示模板

        Returns:
            KGExtractionResult
        """
        if prompt_template is None:
            prompt_template = DEFAULT_KG_EXTRACTION_PROMPT

        prompt = prompt_template.format(text=text)

        response = await self._call_llm(prompt)

        return self._parse_llm_response(response)

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=2, min=5, max=30),
        retry=retry_if_exception_type(httpx.TimeoutException)
    )
    async def generate_answer(
        self,
        question: str,
        context_chunks: List[dict],
        conversation_history: List[dict] = None
    ) -> str:
        """
        基于上下文生成回答

        Args:
            question: 用户问题
            context_chunks: 检索到的上下文块
            conversation_history: 对话历史

        Returns:
            生成的答案
        """
        # 构建上下文
        context = "\n\n".join([
            f"[{i+1}] {chunk['text']}"
            for i, chunk in enumerate(context_chunks)
        ])

        prompt = ANSWER_GENERATION_PROMPT.format(
            question=question,
            context=context
        )

        response = await self._call_llm(prompt)

        return response.strip()

    async def _call_llm(self, prompt: str) -> str:
        """调用 DashScope OpenAI 兼容 API"""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }

        payload = {
            "model": self.model,
            "messages": [
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.7,
            "max_tokens": 2000,
            "enable_thinking": False
        }

        async with httpx.AsyncClient(timeout=300.0) as client:
            response = await client.post(
                self.api_url,
                headers=headers,
                json=payload
            )

            if response.status_code != 200:
                logger.error(f"DashScope API error: {response.status_code} - {response.text}")

            response.raise_for_status()

            result = response.json()

            # OpenAI 兼容格式
            if "choices" in result:
                return result["choices"][0]["message"]["content"]
            else:
                return str(result)

    def _parse_llm_response(self, response: str) -> KGExtractionResult:
        """解析 LLM 返回的 JSON"""
        # 尝试提取 JSON
        json_str = self._extract_json(response)

        if json_str:
            try:
                data = json.loads(json_str)

                nodes = [
                    KGNode(
                        id=n["id"],
                        label=n["label"],
                        aliases=n.get("aliases", []),
                        type=n["type"],
                        description=n.get("description", "")
                    )
                    for n in data.get("nodes", [])
                ]

                edges = [
                    KGEdge(
                        source=e["source"],
                        target=e["target"],
                        label=e["label"],
                        confidence=e.get("confidence", 1.0),
                        evidence=e.get("evidence", "")
                    )
                    for e in data.get("edges", [])
                ]

                return KGExtractionResult(
                    reasoning_step=data.get("reasoning_step", ""),
                    nodes=nodes,
                    edges=edges
                )
            except json.JSONDecodeError:
                pass

        # 如果解析失败，返回空结果
        return KGExtractionResult(
            reasoning_step="解析失败",
            nodes=[],
            edges=[]
        )

    def _extract_json(self, text: str) -> Optional[str]:
        """从文本中提取 JSON 字符串"""
        # 尝试找 ```json ... ``` 格式
        match = re.search(r'```json\s*(.*?)\s*```', text, re.DOTALL)
        if match:
            return match.group(1)

        # 尝试找 ``` ... ``` 格式
        match = re.search(r'```\s*(.*?)\s*```', text, re.DOTALL)
        if match:
            return match.group(1)

        # 尝试直接解析
        match = re.search(r'\{.*\}', text, re.DOTALL)
        if match:
            return match.group(0)

        return None


# 全局实例
llm_extractor = LLMExtractor()


# ========== PROMPTS ==========
DEFAULT_KG_EXTRACTION_PROMPT = """你是一个专业的NLP领域知识图谱构建专家，负责从非结构化的自然语言文本中抽取结构化知识。

【任务目标】
深入理解输入文本，进行指代消解和跨句语义分析，最大化地抽取有价值的实体与关系，构建逻辑严密的知识网络。

【知识体系（Schema）】
实体类型（Core Types）：
- 文档结构类：文档块 | 章节 | 篇
- 知识结构类：知识点 | 概念
- NLP技术类：算法 | 模型 | 工具 | NLP任务 | 数据集 | 指标 | 基准 | 论文
- 人物机构类：人物 | 机构
- 教学辅助类：代码示例 | 练习
- 扩展实体：如果遇到极具价值但不在上述列表的实体，请使用 "其他实体" 并通过标签说明。

关系总览（Core Relations）：
- 演化关系：演化自 / 启发于 / 变体 / 后续发展
- 依赖关系：基于 / 实现于 / 使用 / 前置条件
- 评测关系：评测于 / 被评测 / 优于 / 训练于
- 应用关系：应用于 / 输入为 / 输出为 / 子任务
- 来源关系：由提出 / 发表在 / 创建自
- 语义关系：是 / 矛盾于 / 相关于
- 扩展关系：为了保证知识图谱的丰富性，如果在上述范围外发现明确且重要的新关系，你可以直接定义并使用贴切的中文关系词（如 优化了 / 解决了）。

【核心抽取原则】
1. 深度挖掘与指代消解：还原文本中的代词（如"它"、"该模型"）所指代的真实实体。
2. 实体归一化（消歧）：遇到同一个概念的不同表达（如缩写 BOW、全拼 Bag-of-Words、中文 词袋模型），必须将它们合并为一个实体。选择最具学术代表性的全称作为 label，将其他所有变体放入 aliases 数组中。
3. 全局ID一致性：同义词或同一实体必须使用完全相同的 id（如 "ent_bag_of_words"）。
4. 严格噪声过滤（黑名单）：绝对不要将以下内容抽取为实体：
   - 纯数字或章节编号（如 "7.2", "4.1.1"）
   - 图表引用标识（如 "Figure 3", "表 1", "图7.2"）
   - 无实际知识含义的引导词（如 "Example", "Conclusion"）
   如果你发现实体属于上述噪声，直接丢弃该实体及相关边。
5. 证据与置信度：评估关系成立的置信度 (0.0-1.0)。提取原文片段作为 evidence。
6. 描述增强：为每个节点撰写一个 description，要求：准确、精炼、不超过30字。

【输入文本】
{text}

【输出格式】
严格输出 JSON，格式如下：
{{
  "reasoning_step": "简要分析文本逻辑、识别同义词合并情况以及排除了哪些噪声，不超过50字",
  "nodes": [
    {{
      "id": "全局唯一标识（必须具有辨识度，如 ent_transformer）",
      "label": "实体标准名（与原文保持一致）",
      "aliases": ["别名1", "缩写2", "中文翻译3"],
      "type": "实体类型",
      "description":"节点的简要描述"
    }}
  ],
  "edges": [
    {{
      "source": "头实体id",
      "target": "尾实体id",
      "label": "关系",
      "confidence": 0.9,
      "evidence": "原文片段"
    }}
  ]
}}

请直接输出 JSON，不要包含其他内容。
"""


ANSWER_GENERATION_PROMPT = """你是一个专业的知识图谱问答助手，基于提供的上下文回答用户问题。

【上下文】
{context}

【用户问题】
{question}

请基于上述上下文，回答用户问题。
- 如果上下文中有相关信息，请基于上下文给出准确回答
- 在回答中，使用 [n] 格式引用相关来源，例如：[1]、[2]
- 回答要准确、精炼、有条理
- 如果上下文不足以回答，请明确说明

回答：
"""
