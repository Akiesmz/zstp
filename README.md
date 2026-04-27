# 知识图谱 RAG 问答系统

基于 React + FastAPI 的知识图谱构建与智能问答平台，支持多格式文件导入、D3 力导向图可视化、检索增强生成（RAG）对话。

## 功能特性

- **多格式文件导入**：支持 JSON、CSV、TXT、Markdown、PDF 文件的拖拽上传，自动解析并提取实体与关系
- **文档智能分块**：基于 500 字符 + 50 字符重叠的语义分块，提升 RAG 检索效果
- **LLM 智能提取**：对接 DashScope API（通义千问 qwen3-32b），利用大语言模型从非结构化文本中抽取知识三元组
- **D3 图谱可视化**：提供力导向、环形、网格、同心圆等多种布局，支持缩放、拖拽、节点高亮、点击定位
- **RAG 智能问答**：基于图谱结构与文档块检索的增强生成对话，结合 BFS 子图搜索与关键词检索构建上下文
- **对话管理**：支持多对话创建、切换、删除，对话历史自动保存
- **图谱持久化**：数据存储于 SQLite + ChromaDB 向量数据库，刷新页面后图谱数据自动恢复
- **文档大纲提取**：自动解析文档结构，生成可导航的文档大纲

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | React 18 + TypeScript + Vite |
| 状态管理 | Zustand |
| 图谱渲染 | D3.js |
| HTTP 客户端 | Axios |
| 后端框架 | FastAPI + Uvicorn |
| 数据库 | SQLite + ChromaDB（向量存储） |
| LLM | 通义千问（DashScope API）qwen3-32b |
| Embedding | BGE-M3（本地模型，1024 维） |
| 文件解析 | PyMuPDF（PDF）、内置解析器（JSON/CSV/TXT/MD） |

## 项目结构

```
zstp/
├── backend/                     # 后端 FastAPI 应用
│   ├── main.py                  # FastAPI 入口（含 lifespan 初始化）
│   ├── config.py                # 配置（API Key、模型、分块参数）
│   ├── database.py              # SQLite + ChromaDB 初始化
│   ├── models/
│   │   └── schemas.py           # Pydantic 模型
│   ├── routers/
│   │   ├── documents.py         # 文件上传、文档处理管道
│   │   ├── chat.py              # 对话管理、消息历史、RAG 查询
│   │   ├── knowledge.py          # 知识图谱查询（节点/边/子图）
│   │   └── outline.py            # 文档大纲提取
│   ├── services/
│   │   ├── chunking.py          # 文本分块（500 字符，50 重叠）
│   │   ├── embedding.py         # BGE-M3 向量化
│   │   ├── vector_store.py       # ChromaDB 封装
│   │   ├── llm_extractor.py      # LLM 知识抽取（Prompt 模板）
│   │   ├── graph_builder.py      # 知识图谱构建与查询（含标签去重）
│   │   └── pdf_parser.py         # PDF 文本提取
│   └── requirements.txt
├── frontend/                    # 前端 React 应用
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts        # Axios API 客户端
│   │   ├── components/
│   │   │   ├── chat/            # 对话面板、消息组件
│   │   │   ├── documents/       # 文档上传与管理
│   │   │   ├── knowledge/       # 知识图谱页面
│   │   │   ├── layout/          # 顶部栏、侧边栏
│   │   │   └── outline/         # 文档大纲页面
│   │   ├── stores/
│   │   │   └── appStore.ts      # Zustand 状态管理
│   │   ├── types/
│   │   │   └── index.ts         # TypeScript 类型定义
│   │   ├── App.tsx              # 根组件
│   │   ├── main.tsx             # 入口文件
│   │   └── index.css            # 全局样式
│   └── package.json
├── model/                       # 本地模型
│   └── bge-m3/                 # BGE-M3 Embedding 模型
├── data/                       # 数据目录
│   ├── zstp.db                # SQLite 数据库
│   └── chroma_db/              # ChromaDB 向量数据库
└── README.md
```

## 快速启动

### 环境要求

- [Node.js](https://nodejs.org/) >= 18
- [Python](https://www.python.org/) >= 3.10

### 安装依赖

**前端：**
```bash
cd frontend
npm install
```

**后端：**
```bash
cd backend
pip install -r requirements.txt
```

### 启动开发服务

**后端（端口 8000）：**
```bash
cd backend
python main.py
```

**前端（端口 5173）：**
```bash
cd frontend
npm run dev
```

启动后访问 [http://localhost:5173](http://localhost:5173) 即可使用。

### 生产构建

**前端：**
```bash
cd frontend
npm run build
```

构建产物在 `frontend/dist` 目录，可部署到任意静态服务器。

**后端：**
```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| GET | `/` | 根路径信息 |
| GET/POST | `/api/documents/*` | 文档上传、列表、删除 |
| GET/POST | `/api/chat/*` | 对话管理、消息历史、RAG 问答 |
| GET | `/api/knowledge/*` | 知识图谱查询（节点、边、子图） |
| GET | `/api/outline/*` | 文档大纲提取 |

完整 API 文档访问 `/docs`（Swagger UI）。

## 配置说明

配置通过环境变量或 `backend/config.py` 文件设置：

| 配置项 | 说明 | 默认值 |
|--------|------|--------|
| `DASHSCOPE_API_KEY` | 阿里云 DashScope API 密钥 | `sk-d4d98f9eea534d238ca708453a149155` |
| `LLM_MODEL` | LLM 模型名称 | `qwen3-32b` |
| `CHUNK_SIZE` | 文本分块大小（字符） | `500` |
| `CHUNK_OVERLAP` | 分块重叠大小（字符） | `50` |
| `EMBEDDING_DIM` | Embedding 向量维度 | `1024` |

图谱数据持久化于 `backend/data/` 目录的 SQLite 数据库和 ChromaDB 向量存储。

## 知识图谱抽取

**Prompt 模板**（`llm_extractor.py`）：
- 实体类型：Concept、Model、Algorithm、Tool、NLPTask、Dataset、Metric、Paper、Person、Organization 等
- 关系类型：evolvedFrom、based_on、evaluatedOn、applied_to、isA 等
- 核心原则：共指消解、实体归一化（别名）、ID 一致性、噪声黑名单

**去重机制**（`graph_builder.py`）：
- 基于 `label` 进行全局跨文档去重
- 标签冲突时，保留别名最丰富的节点，其他节点的边迁移至主节点
- 边迁移后删除孤立节点

## 使用说明

1. **导入文档**：点击左侧 "文档" 标签，上传 JSON/CSV/TXT/MD/PDF 文件
2. **构建图谱**：系统自动解析文档，提取实体和关系构建知识图谱
3. **查看图谱**：切换到 "知识图谱" 标签查看可视化图谱，支持多种布局切换
4. **智能问答**：在右侧对话框输入问题，系统基于图谱检索上下文进行回答
5. **文档大纲**：切换到 "大纲" 标签查看当前文档的结构化 outline
6. **定位节点**：点击 AI 回答中的相关节点可定位到图谱对应位置

## 许可证

MIT
