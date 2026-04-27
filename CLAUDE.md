# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**zstp** is a Knowledge Graph RAG Q&A system built with React + FastAPI. It supports multi-format file import, D3 force-directed graph visualization, and Retrieval-Augmented Generation (RAG) dialogue.

Key capabilities:
- Upload JSON/CSV/TXT/MD/PDF files → extract knowledge triples via LLM
- Build knowledge graph with entity alignment and deduplication
- Chat with RAG using both graph structure and document chunk retrieval
- Multiple graph layouts (force-directed, circular, grid, concentric)

## Commands

```bash
# Backend (from project root)
cd backend
pip install -r requirements.txt
python main.py          # Start FastAPI server (uvicorn)

# Frontend (from project root)
cd frontend
npm install
npm run dev             # Vite dev server (port 5173)
npm run build            # Production build
```

## Architecture

### Backend (`backend/`)

**Stack**: FastAPI + SQLite + ChromaDB (vector store) + DashScope API (Tongyi Qianwen LLM)

**Entry**: `backend/main.py` — FastAPI app with lifespan management (DB init)

**Database** (`database.py`):
- SQLite via `get_db_cursor()` context manager — all DB operations use this
- ChromaDB via `VectorStore` singleton — document chunk embeddings for RAG
- Tables: `documents`, `conversations`, `messages`, `kg_nodes`, `kg_edges`

**API Routes** (`routers/`):
- `documents.py` — file upload, processing pipeline, chunking
- `chat.py` — conversation management, message history
- `knowledge.py` — knowledge graph queries
- `outline.py` — document outline extraction

**Services** (`services/`):
- `llm_extractor.py` — LLM extraction with prompt templates (singleton `LLMExtractor`)
- `graph_builder.py` — KG save/query with **label-based global deduplication**
- `chunking.py` — text chunking (500 chars, 50 overlap)
- `embedding.py` — BGE-M3 embeddings
- `vector_store.py` — ChromaDB wrapper
- `pdf_parser.py` — PDF text extraction

**Config** (`config.py`):
- `DASHSCOPE_API_KEY`, `LLM_MODEL = "qwen3-32b"`
- `CHUNK_SIZE = 500`, `CHUNK_OVERLAP = 50`
- `EMBEDDING_DIM = 1024` (BGE-M3)

### Frontend (`frontend/src/`)

**Stack**: React 18 + TypeScript + Vite + Zustand + D3.js

**State** (`stores/appStore.ts`): Zustand store — graph data, conversations, app settings

**API Client** (`api/client.ts`): Axios client for backend communication

**Components** (`components/`): chat, documents, graph, layout, outline — organized by feature

## Knowledge Graph Extraction

**Prompt template** (`llm_extractor.py:DEFAULT_KG_EXTRACTION_PROMPT`):
- Entity types: Concept, Model, Algorithm, Tool, NLPTask, Dataset, Metric, Paper, Person, Organization, etc.
- Relations: evolvedFrom, based_on, evaluatedOn, applied_to, isA, etc.
- Core principles: coreference resolution, entity normalization (aliases), ID consistency, noise blacklist

**Deduplication** (`graph_builder.py:save_extraction_result`):
- Based on `label` (not `id`) — global cross-document deduplication
- On label conflict: keep node with richest aliases as master, migrate all edges
- Delete orphaned nodes after edge migration

## Data Flow

1. **Upload** → `documents.py` → `pdf_parser.py` extracts text
2. **Chunk** → `chunking.py` splits into 500-char chunks
3. **Embed** → `embedding.py` + ChromaDB stores vectors
4. **Extract** → `llm_extractor.py` calls LLM → `graph_builder.py` saves KG
5. **Query KG** → `knowledge.py` → `graph_builder.py` returns nodes/edges
6. **RAG Chat** → `chat.py` queries ChromaDB + KG → `llm_extractor.py` generates answer
