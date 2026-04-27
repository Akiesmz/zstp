import { useEffect, useState } from 'react'
import { useAppStore } from './stores/appStore'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { ChatPanel } from './components/chat/ChatPanel'
import { DocsPage } from './components/documents/DocsPage'
import { KGPage } from './components/knowledge/KGPage'
import { OutlinePage } from './components/outline/OutlinePage'
import { EditModal } from './components/layout/EditModal'
import { SystemSettingsModal } from './components/layout/SystemSettingsModal'
import { documentsApi, chatApi, userApi } from './api/client'
import type { Conversation, Document } from './types'

function App() {
  const {
    currentTab,
    setCurrentTab,
    user,
    setUser,
    documents,
    setDocuments,
    conversations,
    setConversations,
    addConversation,
    removeConversation,
    activeConversation,
    setActiveConversation,
    messages,
    setMessages,
    knowledgeGraph,
    setKnowledgeGraph,
    pendingOutlineDocId,
    setPendingOutlineDocId,
  } = useAppStore()

  const [showEditModal, setShowEditModal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)

  useEffect(() => {
    documentsApi.list().then(setDocuments).catch(console.error)
    chatApi.listConversations().then(setConversations).catch(console.error)
    userApi.getProfile().then(setUser).catch(console.error)
  }, [])

  const handleSelectConversation = async (conv: Conversation) => {
    setActiveConversation(conv)
    try {
      const msgs = await chatApi.getMessages(conv.id)
      setMessages(msgs)
    } catch (error) {
      console.error('Failed to load messages:', error)
      setMessages([])
    }
  }

  const handleNewConversation = async () => {
    try {
      const conv = await chatApi.createConversation('新对话')
      addConversation(conv)
      setActiveConversation(conv)
      setMessages([])
    } catch (error) {
      console.error('Failed to create conversation:', error)
    }
  }

  const handleRenameConversation = (id: number, title: string) => {
    setConversations(convs => convs.map((c: Conversation) => c.id === id ? { ...c, title } : c))
  }

  const handleDeleteConversation = async (id: number) => {
    try {
      await chatApi.deleteConversation(id)
      removeConversation(id)
      if (activeConversation?.id === id) {
        setActiveConversation(null)
        setMessages([])
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error)
    }
  }

  const handleSelectDocument = (doc: Document) => {
    setPendingOutlineDocId(doc.id)
    setCurrentTab('outline')
  }

  const handleDocumentsChange = (docs: Document[] | ((prev: Document[]) => Document[])) => {
    setDocuments(docs)
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar
        user={user}
        onEditUser={() => setShowEditModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
        conversations={conversations}
        activeConversation={activeConversation}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
      />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TopBar />
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div
            key={currentTab}
            style={{
              flex: 1,
              overflow: 'hidden',
              background: '#fff',
              display: 'flex',
              flexDirection: 'column',
              animation: 'pageIn .25s ease'
            }}
          >
            {currentTab === 'chat' && (
              <ChatPanel
                user={user}
                conversations={conversations}
                activeConversation={activeConversation}
                onSelectConversation={handleSelectConversation}
                onNewConversation={handleNewConversation}
                onRenameConversation={handleRenameConversation}
                onDeleteConversation={handleDeleteConversation}
                messages={messages}
                onMessagesChange={setMessages}
              />
            )}
            {currentTab === 'documents' && (
              <DocsPage
                documents={documents}
                onDocumentsChange={handleDocumentsChange}
                onSelectDocument={handleSelectDocument}
              />
            )}
            {currentTab === 'knowledge' && (
              <KGPage
                graph={knowledgeGraph}
                onGraphChange={setKnowledgeGraph}
              />
            )}
            {currentTab === 'outline' && (
              <OutlinePage
                documents={documents}
                pendingOutlineDocId={pendingOutlineDocId}
                onPendingConsumed={() => setPendingOutlineDocId(null)}
              />
            )}
          </div>
        </div>
      </div>
      {showEditModal && (
        <EditModal
          user={user}
          onSave={async (updated) => {
            try {
              await userApi.updateProfile(updated)
              setUser(updated)
            } catch (e) {
              console.error('Failed to update profile:', e)
            }
            setShowEditModal(false)
          }}
          onClose={() => setShowEditModal(false)}
        />
      )}
      {showSettingsModal && (
        <SystemSettingsModal onClose={() => setShowSettingsModal(false)} />
      )}
    </div>
  )
}

export default App