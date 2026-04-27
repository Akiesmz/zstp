import { useState, useEffect, useRef } from 'react'
import { documentsApi } from '../../api/client'
import type { Document } from '../../types'

interface DocsPageProps {
  documents: Document[]
  onDocumentsChange: (docs: Document[] | ((prev: Document[]) => Document[])) => void
  onSelectDocument: (doc: Document) => void
}

export function DocsPage({ documents, onDocumentsChange, onSelectDocument }: DocsPageProps) {
  const [dragOver, setDragOver] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [passwordModal, setPasswordModal] = useState<{ docId: number; file: File } | null>(null)
  const [password, setPassword] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Poll status for processing documents
    const processingDocs = documents.filter(d => d.status === 'pending' || d.status === 'processing')
    if (processingDocs.length === 0) return

    const interval = setInterval(async () => {
      for (const doc of processingDocs) {
        try {
          const status = await documentsApi.getStatus(doc.id)
          onDocumentsChange(prevDocs =>
            prevDocs.map(d =>
              d.id === doc.id
                ? { ...d, status: status.status as Document['status'], progress: status.progress, chunks_count: status.chunks_count, error_message: status.error_message }
                : d
            )
          )
        } catch (e) {
          // ignore
        }
      }
    }, 2000)

    return () => clearInterval(interval)
  }, [documents, onDocumentsChange])

  const MAX_SIZE = 20 * 1024 * 1024 // 20MB

  const handleUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('仅支持 PDF 文件')
      return
    }
    if (file.size > MAX_SIZE) {
      alert(`文件大小超过限制（最大 20MB）：${formatSize(file.size)}`)
      return
    }

    setUploading(true)
    try {
      const doc = await documentsApi.upload(file)
      onDocumentsChange(prev => [doc, ...prev])
    } catch (error: any) {
      if (error.response?.data?.detail === 'PDF_ENCRYPTED') {
        // docId from saved DB record; frontend uses it for password retry
        setPasswordModal({ docId: error.response?.data?.doc_id ?? -1, file })
      } else {
        alert('上传失败: ' + (error.message || '未知错误'))
      }
    } finally {
      setUploading(false)
    }
  }

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    // Upload files one by one
    for (let i = 0; i < files.length; i++) {
      await handleUpload(files[i])
    }
  }

  const handleRetry = async () => {
    if (!password.trim() || !passwordModal) return
    try {
      let doc
      if (passwordModal.docId !== -1) {
        // Use dedicated retry endpoint — re-processes saved file with password
        doc = await documentsApi.retry(passwordModal.docId, password)
      } else {
        // Fallback: re-upload with password appended (docId not available)
        doc = await documentsApi.upload(passwordModal.file, password)
      }
      setPasswordModal(null)
      setPassword('')
      onDocumentsChange(prev => [doc, ...prev])
    } catch (error: any) {
      alert('处理失败: ' + (error.response?.data?.detail || error.message || '未知错误'))
    }
  }

  const handleDelete = async (docId: number) => {
    if (!confirm('确定要删除这个文档吗？')) return
    try {
      await documentsApi.delete(docId)
      onDocumentsChange(prev => prev.filter(d => d.id !== docId))
    } catch (error) {
      alert('删除失败')
    }
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const getStatusColor = (status: Document['status']) => {
    switch (status) {
      case 'ready': return '#22c55e'
      case 'processing': return '#f59e0b'
      case 'error': return '#ef4444'
      default: return '#94a3b8'
    }
  }

  const getStatusLabel = (doc: Document) => {
    if (doc.status === 'ready') return `${doc.chunks_count} 分块`
    if (doc.status === 'processing') return `${Math.round(doc.progress * 100)}%`
    if (doc.status === 'error') return '错误'
    return '等待中'
  }

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#1e2433' }}>已上传文档</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
            共 {documents.length} 份 · 点击文档卡片跳转大纲
          </div>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          style={{
            padding: '9px 16px',
            background: uploading ? '#e5e7eb' : '#4f46e5',
            color: '#fff',
            border: 'none',
            borderRadius: 9,
            cursor: uploading ? 'default' : 'pointer',
            fontSize: 13,
            fontFamily: 'inherit',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            boxShadow: uploading ? 'none' : '0 3px 10px rgba(79,70,229,.3)',
            transition: 'all .15s'
          }}
          onMouseEnter={(e) => { if (!uploading) e.currentTarget.style.background = '#4338ca'; }}
          onMouseLeave={(e) => { if (!uploading) e.currentTarget.style.background = '#4f46e5'; }}
        >
          <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
          {uploading ? '上传中…' : '上传文档'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? '#818cf8' : '#c7d2fe'}`,
          borderRadius: 12,
          padding: '28px 24px',
          textAlign: 'center',
          marginBottom: 24,
          background: dragOver ? '#eef2ff' : '#fafbff',
          cursor: 'pointer',
          transition: 'all .15s'
        }}
      >
        <div style={{ fontSize: 32, marginBottom: 10 }}>📂</div>
        <div style={{ fontSize: 14, fontWeight: 500, color: '#374151', marginBottom: 4 }}>
          拖拽文件到此处，或点击上传
        </div>
        <div style={{ fontSize: 12, color: '#9ca3af' }}>
          支持 PDF · 最大 20MB
        </div>
      </div>

      {/* Document grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {documents.map((doc) => (
          <div
            key={doc.id}
            style={{
              padding: 16,
              border: '1px solid #eaecf0',
              borderRadius: 12,
              background: '#fff',
              transition: 'all .18s',
              boxShadow: '0 1px 4px rgba(0,0,0,.04)',
              cursor: 'pointer'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(79,70,229,.12)'
              e.currentTarget.style.borderColor = '#c7d2fe'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,.04)'
              e.currentTarget.style.borderColor = '#eaecf0'
            }}
            onClick={() => doc.status === 'ready' && onSelectDocument(doc)}
          >
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                background: '#eef2ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                flexShrink: 0
              }}>
                📄
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {editingId === doc.id ? (
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onBlur={() => {
                      onDocumentsChange(documents.map(d =>
                        d.id === doc.id ? { ...d, name: editName || d.name } : d
                      ))
                      setEditingId(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onDocumentsChange(documents.map(d =>
                          d.id === doc.id ? { ...d, name: editName || d.name } : d
                        ))
                        setEditingId(null)
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      width: '100%',
                      fontSize: 13,
                      fontWeight: 500,
                      border: '1.5px solid #6366f1',
                      borderRadius: 6,
                      padding: '2px 6px',
                      outline: 'none',
                      fontFamily: 'inherit'
                    }}
                  />
                ) : (
                  <div style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: '#1e2433',
                    marginBottom: 3,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {doc.name}
                  </div>
                )}
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  {formatSize(doc.size)} · {new Date(doc.created_at).toLocaleDateString('zh-CN')}
                </div>
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {doc.status === 'processing' && (
                    <div style={{ width: '100%', height: 4, borderRadius: 99, background: '#e5e7eb', overflow: 'hidden' }}>
                      <div style={{
                        width: `${doc.progress * 100}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                        borderRadius: 99,
                        transition: 'width .3s'
                      }} />
                    </div>
                  )}
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: doc.status === 'ready' ? '#f0fdf4' : doc.status === 'error' ? '#fef2f2' : '#fefce8',
                    border: `1px solid ${doc.status === 'ready' ? '#bbf7d0' : doc.status === 'error' ? '#fecaca' : '#fef08a'}`,
                    borderRadius: 20,
                    padding: '2px 9px'
                  }}>
                    <div style={{ width: 5, height: 5, borderRadius: '50%', background: getStatusColor(doc.status) }} />
                    <span style={{
                      fontSize: 10.5,
                      color: getStatusColor(doc.status),
                      fontWeight: 500
                    }}>
                      {getStatusLabel(doc)}
                    </span>
                  </div>
                </div>
                {doc.status === 'error' && doc.error_message && (
                  <div style={{ fontSize: 10, color: '#ef4444', marginTop: 4 }}>
                    {doc.error_message}
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 12, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setEditingId(doc.id)
                  setEditName(doc.name.replace(/\.[^.]+$/, ''))
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 7,
                  border: '1px solid #e5e7eb',
                  background: '#fafafa',
                  fontSize: 11.5,
                  color: '#64748b',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all .12s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#eef2ff'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#fafafa'}
              >
                ✏ 重命名
              </button>
              <button
                onClick={() => handleDelete(doc.id)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 7,
                  border: '1px solid #fecaca',
                  background: '#fff5f5',
                  fontSize: 11.5,
                  color: '#ef4444',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all .12s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#fee2e2'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#fff5f5'}
              >
                🗑 删除
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Password Modal */}
      {passwordModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,.45)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'fadeIn .2s'
          }}
          onClick={(e) => e.target === e.currentTarget && setPasswordModal(null)}
        >
          <div style={{
            background: '#fff',
            borderRadius: 16,
            width: 400,
            maxWidth: '92vw',
            boxShadow: '0 24px 64px rgba(0,0,0,.15)',
            animation: 'slideUp .2s ease'
          }}>
            <div style={{ padding: '22px 24px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: "'Noto Serif SC', serif", fontSize: 17, fontWeight: 600 }}>
                文档已加密
              </span>
              <button
                onClick={() => setPasswordModal(null)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  border: '1.5px solid #e5e7eb',
                  background: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  color: '#9ca3af',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>
                {passwordModal.file.name} 需要密码才能解析
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="输入 PDF 密码"
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  border: '1.5px solid #e5e7eb',
                  borderRadius: 8,
                  fontSize: 14,
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
                onFocus={(e) => { e.target.style.borderColor = '#4f46e5'; e.target.style.boxShadow = '0 0 0 3px rgba(79,70,229,.1)'; }}
                onBlur={(e) => { e.target.style.borderColor = '#e5e7eb'; e.target.style.boxShadow = 'none'; }}
              />
            </div>
            <div style={{ padding: '0 24px 24px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setPasswordModal(null)}
                style={{
                  padding: '9px 20px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  background: '#f3f4f6',
                  border: '1.5px solid #e5e7eb',
                  color: '#374151'
                }}
              >
                取消
              </button>
              <button
                onClick={handleRetry}
                style={{
                  padding: '9px 20px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  background: '#4f46e5',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 500
                }}
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
