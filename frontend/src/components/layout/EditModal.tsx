import { useState, useRef } from 'react'
import type { User } from '../../types'
import { Avatar } from './Sidebar'

interface EditModalProps {
  user: User
  onSave: (user: User) => void
  onClose: () => void
}

export function EditModal({ user, onSave, onClose }: EditModalProps) {
  const [form, setForm] = useState({ ...user })
  const fileRef = useRef<HTMLInputElement>(null)

  return (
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
      onClick={(e) => e.target === e.currentTarget && onClose()}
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
          <span style={{ fontFamily: "'Noto Serif SC', serif", fontSize: 17, fontWeight: 600 }}>编辑个人资料</span>
          <button
            onClick={onClose}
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
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 24 }}>
            <div
              onClick={() => fileRef.current?.click()}
              style={{ cursor: 'pointer', position: 'relative', marginBottom: 8 }}
            >
              <Avatar name={form.name} size={72} fontSize={26} />
              <div style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                color: '#fff',
                border: '2px solid #fff'
              }}>
                ✏
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              ref={fileRef}
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const r = new FileReader()
                r.onload = (ev) => setForm(p => ({ ...p, avatar: (ev.target as any).result }))
                r.readAsDataURL(f)
              }}
            />
            <span style={{ fontSize: 11, color: '#94a3b8' }}>点击更换头像</span>
          </div>
          {([
            ['name', '姓名'],
            ['email', '邮箱'],
            ['role', '职位 / 角色']
          ] as const).map(([k, label]) => (
            <div key={k} style={{ marginBottom: 16 }}>
              <label style={{
                display: 'block',
                fontSize: 11,
                fontWeight: 600,
                color: '#6b7280',
                marginBottom: 5,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>
                {label}
              </label>
              <input
                value={form[k]}
                onChange={(e) => setForm(p => ({ ...p, [k]: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  border: '1.5px solid #e5e7eb',
                  borderRadius: 8,
                  fontSize: 14,
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  background: '#fafafa'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#4f46e5'
                  e.target.style.boxShadow = '0 0 0 3px rgba(79,70,229,.1)'
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#e5e7eb'
                  e.target.style.boxShadow = 'none'
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ padding: '0 24px 24px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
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
            onClick={() => { onSave(form); onClose(); }}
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
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
