'use client';

import { useEffect, useState } from 'react';
import { API_URL, normalizeGuests, type Guest } from '../../lib/api';

type Filter = 'all' | 'yes' | 'no';

type Draft = {
  name: string;
  count: number;
  isComing: boolean;
};

const clamp = (n: number) => Math.max(1, Math.min(30, Math.round(n) || 1));

function getInitial(name: string) {
  return name ? name.trim().charAt(0).toUpperCase() : '?';
}

/* ── A single +/- counter ── */
function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="mng-stepper">
      <button
        type="button"
        className="mng-step-btn"
        onClick={() => onChange(clamp(value - 1))}
        aria-label="ลดจำนวน"
      >
        −
      </button>
      <span className="mng-step-val">{value}</span>
      <button
        type="button"
        className="mng-step-btn"
        onClick={() => onChange(clamp(value + 1))}
        aria-label="เพิ่มจำนวน"
      >
        +
      </button>
    </div>
  );
}

/* ── มาร่วมงาน / ไม่สะดวก toggle ── */
function ComingToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="mng-toggle">
      <button
        type="button"
        className={`mng-toggle-btn yes${value ? ' active' : ''}`}
        onClick={() => onChange(true)}
      >
        มาร่วมงาน
      </button>
      <button
        type="button"
        className={`mng-toggle-btn no${!value ? ' active' : ''}`}
        onClick={() => onChange(false)}
      >
        ไม่สะดวก
      </button>
    </div>
  );
}

export default function ManagePage() {
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [busyId, setBusyId] = useState<string | number | null>(null);

  // Inline edit state — only one row edits at a time.
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [draft, setDraft] = useState<Draft>({ name: '', count: 1, isComing: true });

  // New-guest form.
  const [adding, setAdding] = useState(false);
  const [newGuest, setNewGuest] = useState<Draft>({ name: '', count: 1, isComing: true });

  async function loadGuests() {
    setSpinning(true);
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error('API error');
      const list = normalizeGuests(await res.json());
      list.sort((a, b) => {
        if (a.isComing !== b.isComing) return a.isComing ? -1 : 1;
        return String(a.name).localeCompare(String(b.name), 'th');
      });
      setGuests(list);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setSpinning(false);
    }
  }

  useEffect(() => {
    loadGuests();
  }, []);

  function startEdit(g: Guest) {
    setEditingId(g.id ?? null);
    setDraft({ name: g.name, count: clamp(g.count || 1), isComing: g.isComing });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function saveEdit(id: string | number) {
    const name = draft.name.trim();
    if (!name) {
      alert('กรุณากรอกชื่อ');
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, count: draft.count, isComing: draft.isComing }),
      });
      if (!res.ok) throw new Error('save failed');
      setEditingId(null);
      await loadGuests();
    } catch {
      alert('บันทึกไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusyId(null);
    }
  }

  async function removeGuest(g: Guest) {
    if (g.id == null) return;
    if (!confirm(`ลบรายชื่อ "${g.name}" ?`)) return;
    setBusyId(g.id);
    try {
      const res = await fetch(`${API_URL}/${g.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('delete failed');
      if (editingId === g.id) setEditingId(null);
      await loadGuests();
    } catch {
      alert('ลบไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusyId(null);
    }
  }

  async function addGuest() {
    const name = newGuest.name.trim();
    if (!name) {
      alert('กรุณากรอกชื่อ');
      return;
    }
    setBusyId('new');
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, count: newGuest.count, isComing: newGuest.isComing }),
      });
      if (!res.ok) throw new Error('add failed');
      setNewGuest({ name: '', count: 1, isComing: true });
      setAdding(false);
      await loadGuests();
    } catch {
      alert('เพิ่มรายชื่อไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusyId(null);
    }
  }

  const all = guests ?? [];
  const coming = all.filter((g) => g.isComing);
  const notComing = all.filter((g) => !g.isComing);

  const q = query.trim().toLowerCase();
  const filtered = all
    .filter((g) => (filter === 'all' ? true : filter === 'yes' ? g.isComing : !g.isComing))
    .filter((g) => (q ? g.name.toLowerCase().includes(q) : true));

  return (
    <>
      <header className="mng-header">
        <div className="mng-eyebrow">งานทำบุญขึ้นบ้านใหม่</div>
        <h1>จัดการรายชื่อแขก</h1>
        <a className="mng-viewlink" href="/guests">
          ดูแบบรายงาน →
        </a>
      </header>

      <div className="mng-stats">
        <div className="mng-stat">
          <div className="mng-stat-num coming">{guests ? coming.length : '–'}</div>
          <div className="mng-stat-label">กลุ่มที่มา</div>
        </div>
        <div className="mng-stat">
          <div className="mng-stat-num total">
            {guests ? coming.reduce((s, g) => s + (g.count || 0), 0) : '–'}
          </div>
          <div className="mng-stat-label">ท่านที่มา</div>
        </div>
        <div className="mng-stat">
          <div className="mng-stat-num not-coming">{guests ? notComing.length : '–'}</div>
          <div className="mng-stat-label">ไม่สะดวก</div>
        </div>
      </div>

      <div className="mng-toolbar">
        <input
          className="mng-search"
          type="text"
          placeholder="ค้นหาชื่อ…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className={`mng-refresh${spinning ? ' spinning' : ''}`}
          onClick={loadGuests}
          aria-label="รีเฟรช"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
        </button>
      </div>

      <div className="mng-tabs">
        {(
          [
            ['all', 'ทั้งหมด'],
            ['yes', 'มาร่วมงาน'],
            ['no', 'ไม่สะดวก'],
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            className={`mng-tab${filter === key ? ' active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mng-list">
        {/* Add new guest */}
        {adding ? (
          <div className="mng-card editing">
            <input
              className="mng-input"
              type="text"
              placeholder="ชื่อแขก"
              value={newGuest.name}
              autoFocus
              onChange={(e) => setNewGuest({ ...newGuest, name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && addGuest()}
            />
            <div className="mng-edit-row">
              <ComingToggle
                value={newGuest.isComing}
                onChange={(v) => setNewGuest({ ...newGuest, isComing: v })}
              />
              {newGuest.isComing && (
                <Stepper
                  value={newGuest.count}
                  onChange={(n) => setNewGuest({ ...newGuest, count: n })}
                />
              )}
            </div>
            <div className="mng-actions">
              <button
                className="mng-btn save"
                onClick={addGuest}
                disabled={busyId === 'new'}
              >
                {busyId === 'new' ? 'กำลังบันทึก…' : 'เพิ่มรายชื่อ'}
              </button>
              <button
                className="mng-btn ghost"
                onClick={() => {
                  setAdding(false);
                  setNewGuest({ name: '', count: 1, isComing: true });
                }}
              >
                ยกเลิก
              </button>
            </div>
          </div>
        ) : (
          <button className="mng-add" onClick={() => setAdding(true)}>
            + เพิ่มรายชื่อใหม่
          </button>
        )}

        {error ? (
          <div className="mng-state">โหลดข้อมูลไม่สำเร็จ — กรุณากดรีเฟรช</div>
        ) : guests === null ? (
          <div className="mng-state">กำลังโหลดรายชื่อ…</div>
        ) : filtered.length === 0 ? (
          <div className="mng-state">{q ? 'ไม่พบรายชื่อที่ค้นหา' : 'ยังไม่มีรายชื่อ'}</div>
        ) : (
          filtered.map((g) => {
            const editing = editingId === g.id;
            const busy = busyId === g.id;
            const kind = g.isComing ? 'yes' : 'no';
            return (
              <div key={g.id ?? g.name} className={`mng-card${editing ? ' editing' : ''}`}>
                {editing ? (
                  <>
                    <input
                      className="mng-input"
                      type="text"
                      value={draft.name}
                      autoFocus
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />
                    <div className="mng-edit-row">
                      <ComingToggle
                        value={draft.isComing}
                        onChange={(v) => setDraft({ ...draft, isComing: v })}
                      />
                      {draft.isComing && (
                        <Stepper
                          value={draft.count}
                          onChange={(n) => setDraft({ ...draft, count: n })}
                        />
                      )}
                    </div>
                    <div className="mng-actions">
                      <button
                        className="mng-btn save"
                        onClick={() => g.id != null && saveEdit(g.id)}
                        disabled={busy}
                      >
                        {busy ? 'กำลังบันทึก…' : 'บันทึก'}
                      </button>
                      <button className="mng-btn ghost" onClick={cancelEdit} disabled={busy}>
                        ยกเลิก
                      </button>
                      <button
                        className="mng-btn danger"
                        onClick={() => removeGuest(g)}
                        disabled={busy}
                      >
                        ลบ
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mng-row" onClick={() => startEdit(g)}>
                    <div className={`mng-avatar ${kind}`}>{getInitial(g.name)}</div>
                    <div className="mng-info">
                      <div className="mng-name">{g.name}</div>
                      <div className={`mng-status ${kind}`}>
                        {g.isComing ? `มาร่วมงาน · ${g.count || 1} ท่าน` : 'ไม่สะดวกเข้าร่วม'}
                      </div>
                    </div>
                    <span className="mng-edit-hint">แก้ไข</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
