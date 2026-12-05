'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Category, LinkItem,
  subscribeCategories, subscribeLinks,
  addCategory, deleteCategory, updateCategory,
  addLink, deleteLink, updateLink,
  getYoutubeId, getThumbnail,
} from '@/lib/firebase'
import styles from './page.module.css'

// ── Category colors ────────────────────────────────────────────────────────
const PRESET_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e',
  '#06b6d4','#6366f1','#ec4899','#8b5cf6',
]

function hexToRgba(hex: string, alpha: number) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function Home() {
  const [cats, setCats] = useState<Category[]>([])
  const [links, setLinks] = useState<LinkItem[]>([])
  const [activeId, setActiveId] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<null | 'addCat' | 'addLink' | 'editLink' | 'editCat'>(null)
  const [editTarget, setEditTarget] = useState<LinkItem | Category | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const u1 = subscribeCategories(c => { setCats(c); setLoading(false) })
    const u2 = subscribeLinks(setLinks)
    return () => { u1(); u2() }
  }, [])

  const filtered = links.filter(l => {
    const matchCat = activeId === 'all' || l.categoryId === activeId
    const matchSearch = !search || l.title.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  // 분류 목록을 order 기준으로 정렬 (order 없는 항목은 0 취급 → 기존 등록순 유지)
  const sortedCats = [...cats].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  // 분류 순서 변경 (사이드바 화살표)
  const moveCategory = async (index: number, direction: -1 | 1) => {
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= sortedCats.length) return

    const withOrder = sortedCats.map((c, i) => ({ ...c, order: i }))
    const tmp = withOrder[index].order
    withOrder[index].order = withOrder[newIndex].order
    withOrder[newIndex].order = tmp

    await Promise.all(
      withOrder.map(c => updateCategory(c.id, { order: c.order }))
    )
  }

  // 현재 보이는 링크 목록(=하나의 "섹션")을 order 기준으로 정렬
  const sortedFiltered = [...filtered].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  // 지금 보고 있는 섹션 안에서 링크 순서를 위/아래로 교환
  const moveLink = async (index: number, direction: -1 | 1) => {
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= sortedFiltered.length) return

    const withOrder = sortedFiltered.map((l, i) => ({ ...l, order: i }))
    const tmp = withOrder[index].order
    withOrder[index].order = withOrder[newIndex].order
    withOrder[newIndex].order = tmp

    await Promise.all(
      withOrder.map(l => updateLink(l.id, { order: l.order }))
    )
  }

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>▶</span>
          <span className={styles.logoText}>LinkBox</span>
        </div>

        <nav className={styles.nav}>
          {/* 전체 버튼 */}
          <button
            className={styles.catBtn}
            onClick={() => setActiveId('all')}
            style={{
              background: activeId === 'all' ? 'rgba(100,100,100,0.18)' : 'rgba(100,100,100,0.07)',
              color: '#444',
              border: activeId === 'all' ? '1.5px solid rgba(100,100,100,0.3)' : '1.5px solid transparent',
              fontWeight: activeId === 'all' ? 800 : 600,
            }}
          >
            <span className={styles.catName}>전체</span>
            <span className={styles.catCount}>{links.length}</span>
          </button>

          {sortedCats.map((c, index) => (
            <div key={c.id} className={styles.catItem}>
              <div className={styles.catArrows}>
                <button
                  className={styles.arrowBtn}
                  onClick={() => moveCategory(index, -1)}
                  disabled={index === 0}
                  title="위로"
                >
                  ▲
                </button>
                <button
                  className={styles.arrowBtn}
                  onClick={() => moveCategory(index, 1)}
                  disabled={index === sortedCats.length - 1}
                  title="아래로"
                >
                  ▼
                </button>
              </div>
              <button
                className={styles.catBtn}
                onClick={() => setActiveId(c.id)}
                style={{
                  background: activeId === c.id ? hexToRgba(c.color, 0.2) : hexToRgba(c.color, 0.08),
                  color: c.color,
                  border: activeId === c.id ? `1.5px solid ${hexToRgba(c.color, 0.5)}` : '1.5px solid transparent',
                  fontWeight: activeId === c.id ? 800 : 600,
                }}
              >
                <span className={styles.catName}>{c.name}</span>
                <span className={styles.catCount} style={{ background: hexToRgba(c.color, 0.15), color: c.color }}>
                  {links.filter(l => l.categoryId === c.id).length}
                </span>
              </button>
              <button className={styles.catEditBtn} onClick={() => { setEditTarget(c); setModal('editCat') }} title="편집">⋯</button>
            </div>
          ))}
        </nav>

        <button className={styles.addCatBtn} onClick={() => setModal('addCat')}>
          + 분류 추가
        </button>
      </aside>

      {/* Main */}
      <main className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <h1 className={styles.pageTitle}>
              {activeId === 'all' ? '전체' : cats.find(c => c.id === activeId)?.name || ''}
            </h1>
            <span className={styles.linkCount}>{filtered.length}개</span>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                className={styles.searchInput}
                placeholder="검색..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <button className={styles.addBtn} onClick={() => setModal('addLink')}>
              + 링크 추가
            </button>
          </div>
        </header>

        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <p>Firebase 연결 중...</p>
          </div>
        ) : sortedFiltered.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>📭</div>
            <p>{search ? '검색 결과가 없어요' : '저장된 링크가 없어요'}</p>
            <button className={styles.addBtn} onClick={() => setModal('addLink')}>첫 링크 추가하기</button>
          </div>
        ) : (
          <div className={styles.grid}>
            {sortedFiltered.map((link, index) => (
              <LinkCard
                key={link.id}
                link={link}
                catColor={cats.find(c => c.id === link.categoryId)?.color || '#888'}
                canMoveUp={index > 0}
                canMoveDown={index < sortedFiltered.length - 1}
                onMoveUp={() => moveLink(index, -1)}
                onMoveDown={() => moveLink(index, 1)}
                onEdit={() => { setEditTarget(link); setModal('editLink') }}
                onDelete={() => { if (confirm('삭제할까요?')) deleteLink(link.id) }}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      {modal === 'addCat' && (
        <Modal title="분류 추가" onClose={() => setModal(null)}>
          <AddCategoryForm onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'editCat' && editTarget && 'color' in editTarget && (
        <Modal title="분류 편집" onClose={() => setModal(null)}>
          <EditCategoryForm cat={editTarget as Category} onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'addLink' && (
        <Modal title="링크 추가" onClose={() => setModal(null)}>
          <LinkForm cats={cats} defaultCatId={activeId !== 'all' ? activeId : undefined} onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'editLink' && editTarget && 'url' in editTarget && (
        <Modal title="링크 편집" onClose={() => setModal(null)}>
          <LinkForm cats={cats} editTarget={editTarget as LinkItem} onDone={() => setModal(null)} />
        </Modal>
      )}
    </div>
  )
}

// ── Link Card ──────────────────────────────────────────────────────────────
function LinkCard({ link, catColor, canMoveUp, canMoveDown, onMoveUp, onMoveDown, onEdit, onDelete }: {
  link: LinkItem
  catColor: string
  canMoveUp: boolean
  canMoveDown: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className={styles.card}>
      <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.cardThumbLink}>
        <div className={styles.cardThumb}>
          {link.thumbnail ? (
            <img
              src={link.thumbnail}
              alt={link.title}
              className={styles.thumbImg}
              onError={(e) => {
                const img = e.currentTarget
                if (img.src.includes('mqdefault')) {
                  img.src = img.src.replace('mqdefault', 'hqdefault')
                } else if (img.src.includes('hqdefault')) {
                  img.src = img.src.replace('hqdefault', 'maxresdefault')
                } else {
                  img.style.display = 'none'
                }
              }}
            />
          ) : (
            <div className={styles.thumbFallback}>
              <span className={styles.playIcon}>▶</span>
            </div>
          )}
          <div className={styles.thumbOverlay}>
            <span className={styles.playBadge}>▶ 열기</span>
          </div>
        </div>
      </a>
      <div className={styles.cardBody}>
        <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.cardTitleLink}>
          <p className={styles.cardTitle}>{link.title}</p>
        </a>
        <div className={styles.cardMeta}>
          <span
            className={styles.cardCat}
            style={{
              background: hexToRgba(catColor, 0.12),
              color: catColor,
              borderColor: hexToRgba(catColor, 0.3),
            }}
          >
            {link.categoryName}
          </span>
          <div className={styles.cardActions}>
            <button className={styles.iconBtn} onClick={onMoveUp} disabled={!canMoveUp} title="위로">▲</button>
            <button className={styles.iconBtn} onClick={onMoveDown} disabled={!canMoveDown} title="아래로">▼</button>
            <button className={styles.iconBtn} onClick={onEdit} title="편집">✏</button>
            <button className={`${styles.iconBtn} ${styles.iconBtnDanger}`} onClick={onDelete} title="삭제">✕</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Modal ──────────────────────────────────────────────────────────────────
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div className={styles.overlay} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{title}</h2>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div className={styles.modalBody}>{children}</div>
      </div>
    </div>
  )
}

// ── Add Category Form ──────────────────────────────────────────────────────
function AddCategoryForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(PRESET_COLORS[0])
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!name.trim()) return
    setSaving(true)
    await addCategory(name.trim(), color)
    onDone()
  }

  return (
    <div className={styles.form}>
      <label className={styles.label}>분류 이름</label>
      <input className={styles.input} placeholder="예: 요리, 여행, IT..." value={name} onChange={e => setName(e.target.value)} autoFocus />
      <label className={styles.label} style={{ marginTop: 12 }}>색상</label>
      <div className={styles.colorPicker}>
        {PRESET_COLORS.map(c => (
          <button key={c} className={`${styles.colorSwatch} ${color === c ? styles.colorSwatchActive : ''}`}
            style={{ background: c }} onClick={() => setColor(c)} />
        ))}
      </div>
      <div className={styles.formFooter}>
        <button className={styles.cancelBtn} onClick={onDone}>취소</button>
        <button className={styles.saveBtn} onClick={submit} disabled={saving || !name.trim()}>
          {saving ? '추가 중...' : '추가'}
        </button>
      </div>
    </div>
  )
}

// ── Edit Category Form ─────────────────────────────────────────────────────
function EditCategoryForm({ cat, onDone }: { cat: Category; onDone: () => void }) {
  const [name, setName] = useState(cat.name)
  const [color, setColor] = useState(cat.color)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    await updateCategory(cat.id, { name: name.trim(), color })
    onDone()
  }

  const handleDelete = async () => {
    if (!confirm(`"${cat.name}" 분류와 이 분류의 모든 링크를 삭제할까요?`)) return
    await deleteCategory(cat.id)
    onDone()
  }

  return (
    <div className={styles.form}>
      <label className={styles.label}>분류 이름</label>
      <input className={styles.input} value={name} onChange={e => setName(e.target.value)} autoFocus />
      <label className={styles.label} style={{ marginTop: 12 }}>색상</label>
      <div className={styles.colorPicker}>
        {PRESET_COLORS.map(c => (
          <button key={c} className={`${styles.colorSwatch} ${color === c ? styles.colorSwatchActive : ''}`}
            style={{ background: c }} onClick={() => setColor(c)} />
        ))}
      </div>
      <div className={styles.formFooter}>
        <button className={`${styles.cancelBtn} ${styles.dangerBtn}`} onClick={handleDelete}>삭제</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={styles.cancelBtn} onClick={onDone}>취소</button>
          <button className={styles.saveBtn} onClick={submit} disabled={saving}>저장</button>
        </div>
      </div>
    </div>
  )
}

// ── Link Form ──────────────────────────────────────────────────────────────
function LinkForm({ cats, editTarget, defaultCatId, onDone }: {
  cats: Category[]
  editTarget?: LinkItem
  defaultCatId?: string
  onDone: () => void
}) {
  const [url, setUrl] = useState(editTarget?.url || '')
  const [title, setTitle] = useState(editTarget?.title || '')
  const [catId, setCatId] = useState(editTarget?.categoryId || defaultCatId || cats[0]?.id || '')
  const [thumb, setThumb] = useState<string | null>(editTarget?.thumbnail || null)
  const [saving, setSaving] = useState(false)

  const handleUrlChange = (val: string) => {
    setUrl(val)
    const t = getThumbnail(val)
    setThumb(t)
    if (!title && t) {
      const id = getYoutubeId(val)
      if (id) setTitle(`유튜브 동영상`)
    }
  }

  const submit = async () => {
    if (!url.trim() || !title.trim() || !catId) return
    setSaving(true)
    const cat = cats.find(c => c.id === catId)
    const payload = {
      url: url.trim(),
      title: title.trim(),
      categoryId: catId,
      categoryName: cat?.name || '',
      thumbnail: getThumbnail(url.trim()),
      videoId: getYoutubeId(url.trim()),
    }
    if (editTarget) {
      await updateLink(editTarget.id, payload)
    } else {
      await addLink(payload)
    }
    onDone()
  }

  return (
    <div className={styles.form}>
      <label className={styles.label}>유튜브 URL</label>
      <input
        className={styles.input}
        placeholder="https://youtube.com/watch?v=..."
        value={url}
        onChange={e => handleUrlChange(e.target.value)}
        autoFocus
      />
      {thumb && (
        <div className={styles.previewWrap}>
          <img src={thumb} alt="미리보기" className={styles.previewThumb} />
          <div className={styles.previewPlay}>▶</div>
        </div>
      )}
      <label className={styles.label} style={{ marginTop: 12 }}>제목</label>
      <input className={styles.input} placeholder="저장할 이름" value={title} onChange={e => setTitle(e.target.value)} />
      <label className={styles.label} style={{ marginTop: 12 }}>분류</label>
      {cats.length === 0 ? (
        <p className={styles.hint}>먼저 분류를 추가하세요</p>
      ) : (
        <select className={styles.select} value={catId} onChange={e => setCatId(e.target.value)}>
          {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      <div className={styles.formFooter}>
        <button className={styles.cancelBtn} onClick={onDone}>취소</button>
        <button className={styles.saveBtn} onClick={submit} disabled={saving || !url.trim() || !title.trim() || !catId}>
          {saving ? '저장 중...' : editTarget ? '저장' : '추가'}
        </button>
      </div>
    </div>
  )
}
