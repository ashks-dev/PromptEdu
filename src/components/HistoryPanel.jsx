import { useState } from 'react'

function HistorySidebar({
  items,
  onOpen,
  onDelete,
  onClear,
  onNew,
  onCollapse,
  onExpand,
  onClose,
  newDisabled,
  collapsed = false,
  mobile = false,
}) {
  if (collapsed) {
    return (
      <aside className="hidden w-11 rounded-2xl border border-slate-800 bg-slate-900 p-2 xl:flex xl:flex-col xl:items-center">
        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand history sidebar"
          title="Expand history sidebar"
          className="rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-800"
        >
          ›
        </button>
      </aside>
    )
  }

  return (
    <aside
      className={`flex min-h-0 flex-col rounded-2xl border border-slate-800 bg-slate-900 p-4 ${
        mobile
          ? 'h-full w-[min(85vw,300px)]'
          : 'hidden h-[calc(100vh-4rem)] min-h-[320px] xl:flex'
      }`}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold">History</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNew}
            disabled={newDisabled}
            className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            New
          </button>
          {mobile ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-800 xl:hidden"
            >
              ×
            </button>
          ) : (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse history sidebar"
              title="Collapse history sidebar"
              className="hidden rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-800 xl:block"
            >
              ‹
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="flex-1 py-2 text-sm text-slate-500">No history yet.</p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2"
            >
              <p className="truncate text-sm text-slate-200" title={item.title}>
                {item.title}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {item.detail && <>{item.detail} · </>}
                {new Date(item.createdAt).toLocaleString()}
              </p>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label={`Delete ${item.title}`}
                  className="text-xs text-red-300 hover:text-red-200"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="mt-3 border-t border-slate-800 pt-3 text-left text-xs text-red-300 hover:text-red-200"
        >
          Clear History
        </button>
      )}
    </aside>
  )
}

function HistoryPanel({
  items,
  onOpen,
  onDelete,
  onClear,
  onNew,
  newDisabled = false,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const openHistoryItem = (historyId) => {
    setDrawerOpen(false)
    onOpen(historyId)
  }

  const startNew = () => {
    setDrawerOpen(false)
    onNew()
  }

  return (
    <div
      className={`mx-auto grid max-w-[1440px] items-start gap-5 ${
        collapsed
          ? 'xl:grid-cols-[44px_minmax(0,1fr)]'
          : 'xl:grid-cols-[240px_minmax(0,1fr)]'
      }`}
    >
      <HistorySidebar
        items={items}
        onOpen={openHistoryItem}
        onDelete={onDelete}
        onClear={onClear}
        onNew={startNew}
        onCollapse={() => setCollapsed(true)}
        onExpand={() => setCollapsed(false)}
        newDisabled={newDisabled}
        collapsed={collapsed}
      />

      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3 xl:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-cyan-400"
          >
            History ({items.length})
          </button>
          <button
            type="button"
            onClick={startNew}
            disabled={newDisabled}
            className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            New
          </button>
        </div>
        {children}
      </div>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 xl:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="h-full"
            onClick={(event) => event.stopPropagation()}
          >
            <HistorySidebar
              items={items}
              onOpen={openHistoryItem}
              onDelete={onDelete}
              onClear={onClear}
              onNew={startNew}
              onClose={() => setDrawerOpen(false)}
              mobile
            />
          </div>
        </div>
      )}

    </div>
  )
}

export default HistoryPanel
