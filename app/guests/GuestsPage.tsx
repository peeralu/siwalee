'use client';

import { useEffect, useState } from 'react';
import { API_URL, normalizeGuests, type Guest } from '../../lib/api';

type Filter = 'all' | 'yes' | 'no';

function getInitial(name: string) {
  return name ? name.trim().charAt(0).toUpperCase() : '?';
}

function GuestCard({ guest, delay }: { guest: Guest; delay: number }) {
  const kind = guest.isComing ? 'yes' : 'no';
  return (
    <div className="guest-card" style={{ animationDelay: `${delay}ms` }}>
      <div className={`guest-avatar ${kind}`}>{getInitial(guest.name)}</div>
      <div className="guest-info">
        <div className="guest-name">{guest.name}</div>
        <div className={`guest-status ${kind}`}>
          {guest.isComing ? 'ยืนยันเข้าร่วมงาน' : 'ไม่สะดวกเข้าร่วม'}
        </div>
      </div>
      <div className="guest-count">
        <span className="num">{guest.count || 1}</span>
        <span className="unit">ท่าน</span>
      </div>
    </div>
  );
}

function StateBox({ icon, children }: { icon: 'info' | 'person'; children: React.ReactNode }) {
  return (
    <div className="state-box">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        {icon === 'info' ? (
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </>
        ) : (
          <>
            <circle cx="12" cy="8" r="4" />
            <path d="M6 20v-2a6 6 0 0 1 12 0v2" />
          </>
        )}
      </svg>
      <p>{children}</p>
    </div>
  );
}

export default function GuestsPage() {
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [spinning, setSpinning] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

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
      setLastUpdated(
        'อัปเดตล่าสุด ' +
          new Date().toLocaleTimeString('th-TH', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
      );
    } catch {
      setError(true);
    } finally {
      setSpinning(false);
    }
  }

  useEffect(() => {
    loadGuests();
  }, []);

  const all = guests ?? [];
  const coming = all.filter((g) => g.isComing);
  const notComing = all.filter((g) => !g.isComing);

  const filtered = filter === 'all' ? all : filter === 'yes' ? coming : notComing;
  const filteredComing = filtered.filter((g) => g.isComing);
  const filteredNotComing = filtered.filter((g) => !g.isComing);

  return (
    <>
      <header className="guests-header">
        <div className="eyebrow">งานทำบุญขึ้นบ้านใหม่</div>
        <h1>รายชื่อแขกผู้มีเกียรติ</h1>
      </header>

      <div className="stats">
        <div className="stat-box">
          <div className="stat-num coming">{guests ? coming.length : '–'}</div>
          <div className="stat-label">กลุ่มที่มา</div>
        </div>
        <div className="stat-box">
          <div className="stat-num total">
            {guests ? coming.reduce((s, g) => s + (g.count || 0), 0) : '–'}
          </div>
          <div className="stat-label">ท่านที่มา</div>
        </div>
        <div className="stat-box">
          <div className="stat-num not-coming">{guests ? notComing.length : '–'}</div>
          <div className="stat-label">ไม่สะดวก</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-tabs">
          {(
            [
              ['all', 'ทั้งหมด'],
              ['yes', 'มาร่วมงาน'],
              ['no', 'ไม่สะดวก'],
            ] as [Filter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              className={`tab${filter === key ? ' active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <button className={`btn-refresh${spinning ? ' spinning' : ''}`} onClick={loadGuests}>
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
          รีเฟรช
        </button>
      </div>

      <div className="list-wrap">
        {error ? (
          <StateBox icon="info">
            โหลดข้อมูลไม่สำเร็จ
            <br />
            กรุณากดรีเฟรชอีกครั้ง
          </StateBox>
        ) : guests === null ? (
          <StateBox icon="info">กำลังโหลดรายชื่อ...</StateBox>
        ) : filtered.length === 0 ? (
          <StateBox icon="person">ยังไม่มีรายชื่อ</StateBox>
        ) : (
          <>
            {filteredComing.length > 0 && (
              <>
                <div className="section-title">มาร่วมงาน ({filteredComing.length} กลุ่ม)</div>
                {filteredComing.map((g, i) => (
                  <GuestCard key={g.id ?? `${g.name}-${i}`} guest={g} delay={i * 40} />
                ))}
              </>
            )}
            {filteredNotComing.length > 0 && (
              <>
                <div className="section-title">
                  ไม่สะดวกเข้าร่วม ({filteredNotComing.length} กลุ่ม)
                </div>
                {filteredNotComing.map((g, i) => (
                  <GuestCard
                    key={g.id ?? `${g.name}-${i}`}
                    guest={g}
                    delay={(filteredComing.length + i) * 40}
                  />
                ))}
              </>
            )}
          </>
        )}
      </div>

      <div className="last-updated">{lastUpdated}</div>
    </>
  );
}
