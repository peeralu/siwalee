'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL, normalizeGuests } from '../lib/api';

const LIST_KEY = 'b_list6';
const MINE_KEY = 'b_mine6';

type Entry = {
  id: number;
  name: string;
  yes: boolean;
  count: number;
};

const STRIP_PHOTOS = ['/img/p9.jpg', '/img/p10.jpg', '/img/p11.jpg'];
const COLLAGE_PHOTOS = ['/img/p4.jpg', '/img/p29.jpg', '/img/p7.jpg'];
const GALLERY_PHOTOS = ['/img/h5.jpg', '/img/p18.jpg', '/img/p22.jpg', '/img/p27.JPG', '/img/p21.jpg'];
const ALL_PHOTOS = [...STRIP_PHOTOS, ...COLLAGE_PHOTOS, ...GALLERY_PHOTOS];

const getList = (): Entry[] => {
  try {
    return JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]') || [];
  } catch {
    return [];
  }
};
const saveList = (l: Entry[]) => localStorage.setItem(LIST_KEY, JSON.stringify(l));

export default function InvitationPage() {
  const [name, setName] = useState('');
  const [count, setCount] = useState(1);
  const [shake, setShake] = useState(false);
  const [confirmData, setConfirmData] = useState<Entry | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [displayTotal, setDisplayTotal] = useState(0);
  const [counterSub, setCounterSub] = useState('รอการตอบรับจากทุกท่าน');
  const [adminVisible, setAdminVisible] = useState(false);
  const [adminList, setAdminList] = useState<Entry[]>([]);
  const [lbIdx, setLbIdx] = useState<number | null>(null);
  const lastTotalRef = useRef(0);
  const nameRef = useRef<HTMLInputElement>(null);

  const refreshCounter = useCallback(async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error();
      const guests = normalizeGuests(await res.json());
      const coming = guests.filter((g) => g.isComing);
      const total = coming.reduce((s, g) => s + (g.count || 0), 0);
      const from = lastTotalRef.current;
      lastTotalRef.current = total;
      const dur = 600;
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - t0) / dur, 1);
        setDisplayTotal(Math.round(from + (total - from) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const notComingCount = guests
        .filter((g) => !g.isComing)
        .reduce((s, g) => s + (g.count || 0), 0);
      setCounterSub(coming.length === 0 ? 'รอการตอบรับจากทุกท่าน' : `ไม่สะดวก ${notComingCount} ท่าน`);
    } catch (e) {
      console.error('refreshCounter error:', e);
    }
  }, []);

  useEffect(() => {
    refreshCounter();
    const mine = localStorage.getItem(MINE_KEY);
    if (mine) {
      try {
        setConfirmData(JSON.parse(mine));
      } catch {}
    }
    if (new URLSearchParams(window.location.search).has('admin')) {
      setAdminVisible(true);
      setAdminList(getList());
    }
  }, [refreshCounter]);

  async function submit(isYes: boolean) {
    const trimmed = name.trim();
    if (!trimmed) {
      setShake(true);
      nameRef.current?.focus();
      setTimeout(() => setShake(false), 400);
      return;
    }
    const savedMine = localStorage.getItem(MINE_KEY);
    const existingId = savedMine ? (JSON.parse(savedMine) as Entry).id : null;
    const init = {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed, count, isComing: isYes }),
    };
    let entry: Entry;
    try {
      let res = existingId
        ? await fetch(`${API_URL}/${existingId}`, { method: 'PUT', ...init })
        : await fetch(API_URL, { method: 'POST', ...init });
      if (existingId && res.status === 404) {
        // stale local id (server data was cleared) — create a fresh entry instead
        res = await fetch(API_URL, { method: 'POST', ...init });
      }
      if (!res.ok) throw new Error('Post failed');
      const saved = await res.json();
      entry = { id: saved.id, name: saved.name, yes: saved.isComing, count: saved.count };
    } catch {
      alert('เกิดข้อผิดพลาดในการส่งข้อมูล กรุณาลองอีกครั้ง');
      return;
    }
    const list = getList().filter(
      (r) => r.id !== entry.id && r.name.toLowerCase() !== entry.name.toLowerCase(),
    );
    list.push(entry);
    saveList(list);
    localStorage.setItem(MINE_KEY, JSON.stringify(entry));
    refreshCounter();
    setConfirmData(entry);
    setSuccessOpen(true);
    if (adminVisible) setAdminList(getList());
  }

  function goBack() {
    localStorage.removeItem(MINE_KEY);
    setConfirmData(null);
    setName('');
    setCount(1);
  }

  async function clearAll() {
    if (!confirm('ล้างข้อมูลทั้งหมด? (ลบออกจากฐานข้อมูลด้วย)')) return;
    try {
      const res = await fetch(API_URL, { method: 'DELETE' });
      if (!res.ok) throw new Error();
    } catch {
      alert('ลบข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง');
      return;
    }
    localStorage.removeItem(LIST_KEY);
    localStorage.removeItem(MINE_KEY);
    lastTotalRef.current = 0;
    refreshCounter();
    setAdminList([]);
  }

  const openLb = (src: string) => setLbIdx(Math.max(0, ALL_PHOTOS.indexOf(src)));
  const closeLb = () => setLbIdx(null);
  const stepLb = (d: number) =>
    setLbIdx((i) => (i === null ? i : (i + d + ALL_PHOTOS.length) % ALL_PHOTOS.length));

  useEffect(() => {
    if (lbIdx === null) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') stepLb(-1);
      if (e.key === 'ArrowRight') stepLb(1);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lbIdx]);

  return (
    <>
      {/* Portrait-only overlay */}
      <div id="rotate-overlay">
        <div className="rotate-icon">📱</div>
        <div className="rotate-title">กรุณาหมุนหน้าจอ</div>
        <div className="rotate-sub">
          เว็บไซต์นี้ออกแบบสำหรับ
          <br />
          การแสดงผลในแนวตั้งเท่านั้น
        </div>
      </div>

      {/* ════ INTRO EDITORIAL ════ */}
      <section className="intro" id="intro">
        <div className="intro-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/p1.jpg" alt="บ้านใหม่" className="intro-p1" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/p2.jpg" alt="บ้านใหม่" className="intro-p2" />
        </div>
        <div className="intro-right">
          <h2 className="intro-heading">
            งานทำบุญ
            <br />
            ขึ้นบ้านใหม่
          </h2>
          <div className="intro-script">Siwalee Bangna km.13</div>
          <p className="intro-body">
            ขอเชิญท่านและครอบครัว
            <br />
            ร่วมงานทำบุญขึ้นบ้านใหม่
            <br />
            เพื่อเป็นสิริมงคลแก่บ้านและครอบครัว
          </p>
          <div className="intro-date-block">
            <div className="idb-label">วันและเวลา</div>
            <div className="idb-val">วันเสาร์ที่ 18 กรกฎาคม พ.ศ. 2569</div>
            <div className="idb-val idb-sub">เริ่ม 09:30 น. เป็นต้นไป</div>
          </div>
          <div className="intro-date-block" style={{ marginTop: 14 }}>
            <div className="idb-label">สถานที่</div>
            <div className="idb-val">หมู่บ้านสีวลี บางนา กม.13</div>
            <div className="idb-val idb-sub">บ้านเลขที่ 495/9 ซอย 1</div>
          </div>
        </div>
      </section>

      {/* ════ HERO ════ */}
      <section className="hero" id="home">
        <div className="hero-bg" style={{ backgroundImage: "url('/img/p4.jpg')" }} />
        <div className="hero-grad" />
        <div className="hero-content">
          <a className="hero-scroll" href="#rsvp">
            <div className="scroll-line" />
            scroll
          </a>
        </div>
      </section>

      {/* ════ RSVP ════ */}
      <div className="rsvp-section" id="rsvp">
        <div className="rsvp-grid">
          <div>
            <div className="rsvp-eyebrow">R.S.V.P</div>
            <h2 className="rsvp-heading">
              ยืนยันการ
              <br />
              เข้าร่วม
            </h2>
            <p className="rsvp-desc">
              กรุณาแจ้งยืนยันการเข้าร่วมงาน เพื่อให้เราเตรียม
              <br />
              ต้อนรับท่านได้อย่างอบอุ่นที่สุด
            </p>
            <div className="rsvp-divider" />
            <div className="rsvp-counter">
              <div className="rsvp-counter-num">{displayTotal}</div>
              <div>
                <div className="rsvp-counter-label">ท่าน ยืนยันมาแล้ว</div>
                <div className="rsvp-counter-sub">{counterSub}</div>
              </div>
            </div>
          </div>

          <div>
            <div className="rsvp-card" style={{ display: confirmData ? 'none' : undefined }}>
              <label className="rsvp-field-label" htmlFor="nameInput">
                ชื่อ – นามสกุล
              </label>
              <input
                type="text"
                className={`rsvp-input${shake ? ' shake' : ''}`}
                id="nameInput"
                placeholder="กรอกชื่อของท่าน"
                value={name}
                onChange={(e) => setName(e.target.value)}
                ref={nameRef}
              />

              <label className="rsvp-field-label">จำนวนผู้เข้าร่วม</label>
              <div className="stepper">
                <button
                  className="step-btn"
                  type="button"
                  onClick={() => setCount((c) => Math.max(1, c - 1))}
                >
                  −
                </button>
                <div className="step-display">{count} ท่าน</div>
                <button
                  className="step-btn"
                  type="button"
                  onClick={() => setCount((c) => Math.min(30, c + 1))}
                >
                  +
                </button>
              </div>

              <div className="btn-row">
                <button className="btn-yes" onClick={() => submit(true)}>
                  ✓ มาแน่นอน
                </button>
                <button className="btn-no" onClick={() => submit(false)}>
                  ไม่สะดวก
                </button>
              </div>
            </div>

          <div className={`confirm-box${confirmData ? ' show' : ''}`}>
            <span className="cf-name">
              {confirmData &&
                (confirmData.yes
                  ? `ยินดีต้อนรับ ${confirmData.name}!`
                  : `รับทราบแล้วนะคะ ${confirmData.name}`)}
            </span>
            <span className="cf-msg">
              {confirmData &&
                (confirmData.yes ? (
                  <>นัดกันวันเสาร์ที่ 18 กรกฎาคม 2569 นะคะ 🌿</>
                ) : (
                  <>
                    เสียดายที่ไม่ได้พบกัน
                    <br />
                    ขออนุโมทนาบุญด้วยนะคะ
                  </>
                ))}
            </span>
            <span
              className="cf-badge"
              style={{ display: confirmData?.yes ? 'inline-block' : 'none' }}
            >
              {confirmData?.yes ? `${confirmData.count} ท่าน` : ''}
            </span>
            <br />
            <button className="btn-edit" onClick={goBack}>
              ← กลับ
            </button>
          </div>
          </div>
        </div>

          <div
            className={`success-dialog${successOpen ? ' show' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="successTitle"
          >
            <div className="success-dialog__panel">
              <div className="success-dialog__title" id="successTitle">
                ส่งข้อมูลสำเร็จ
              </div>
              <div className="success-dialog__text">
                ขอบคุณสำหรับการยืนยันเข้าร่วมงานค่ะ เราได้รับข้อมูลของคุณเรียบร้อยแล้ว
              </div>
              <button
                type="button"
                className="success-dialog__button"
                onClick={() => setSuccessOpen(false)}
              >
                ปิด
              </button>
            </div>
          </div>

          <div className={`admin-panel${adminVisible ? ' show' : ''}`}>
            <div className="admin-head">
              <span className="admin-head-lbl">รายชื่อผู้ยืนยัน</span>
              <button className="btn-clear" onClick={clearAll}>
                ล้างทั้งหมด
              </button>
            </div>
            <div className="rsvp-list">
              {adminList.length === 0 ? (
                <p className="no-rsvp">ยังไม่มีผู้ยืนยันค่ะ</p>
              ) : (
                [...adminList].reverse().map((r) => (
                  <div key={r.id} className={`rsvp-entry ${r.yes ? 'yes' : 'no'}`}>
                    <span>{r.yes ? '✅' : '❌'}</span>
                    <span className="entry-name">{r.name}</span>
                    <span className={`entry-chip ${r.yes ? 'yes' : 'no'}`}>
                      {r.yes ? `${r.count} ท่าน` : 'ไม่สะดวก'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
      </div>

      {/* STRIP 3 */}
      <div className="strip">
        {STRIP_PHOTOS.map((src) => (
          <div key={src} className="strip-cell" onClick={() => openLb(src)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" />
            <div className="strip-cell-overlay" />
          </div>
        ))}
      </div>

      {/* COLLAGE */}
      <div className="collage">
        {COLLAGE_PHOTOS.map((src, i) => (
          <div key={src} className={`col-cell${i === 0 ? ' tall' : ''}`} onClick={() => openLb(src)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" />
            <div className="col-overlay" />
          </div>
        ))}
      </div>

      {/* ════ SCHEDULE ════ */}
      <div className="ruled" />
      <div id="schedule" style={{ background: 'var(--white)' }}>
        <div className="section">
          <span className="sec-tag">Schedule</span>
          <h2 className="sec-title">
            กำหนดการ
            <br />
            <em>วันงาน</em>
          </h2>
          <div className="timeline">
            <div className="tl-row">
              <div className="tl-left">
                <div className="tl-dot">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="17"
                    height="17"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                </div>
                <div className="tl-line" />
              </div>
              <div className="tl-right">
                <p className="tl-time">09:30 น.</p>
                <p className="tl-event">จัดเตรียมสถานที่และต้อนรับแขกผู้มีเกียรติ</p>
              </div>
            </div>
            <div className="tl-row">
              <div className="tl-left">
                <div className="tl-dot">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="17"
                    height="17"
                  >
                    <path d="M12 22c0 0-4-5-4-9a4 4 0 0 1 8 0c0 4-4 9-4 9z" />
                    <path d="M12 22c0 0-5-3-6-7a3 3 0 0 1 4-3c1 1 2 4 2 10z" />
                    <path d="M12 22c0 0 5-3 6-7a3 3 0 0 0-4-3c-1 1-2 4-2 10z" />
                    <line x1="12" y1="22" x2="12" y2="24" />
                  </svg>
                </div>
                <div className="tl-line" />
              </div>
              <div className="tl-right">
                <p className="tl-time">10:00 น.</p>
                <p className="tl-event">อาราธนาพระสงฆ์ เจริญพระพุทธมนต์</p>
                <p className="tl-sub">นิมนต์พระจากวัดบางพลีใหญ่ (วัดหลวงพ่อโต)</p>
              </div>
            </div>
            <div className="tl-row">
              <div className="tl-left">
                <div className="tl-dot">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="17"
                    height="17"
                  >
                    <path d="M4 8c0 0 0 8 8 8s8-8 8-8" />
                    <line x1="3" y1="8" x2="21" y2="8" />
                    <line x1="9" y1="16" x2="9" y2="19" />
                    <line x1="15" y1="16" x2="15" y2="19" />
                    <line x1="7" y1="19" x2="17" y2="19" />
                  </svg>
                </div>
                <div className="tl-line" />
              </div>
              <div className="tl-right">
                <p className="tl-time">11:00 น.</p>
                <p className="tl-event">ถวายภัตตาหารเพลแด่พระสงฆ์</p>
              </div>
            </div>
            <div className="tl-row">
              <div className="tl-left">
                <div className="tl-dot">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="17"
                    height="17"
                  >
                    <line x1="8" y1="2" x2="8" y2="22" />
                    <path d="M6 2v4a2 2 0 0 0 4 0V2" />
                    <line x1="16" y1="2" x2="16" y2="8" />
                    <path d="M14 8s-1 2-1 5 1 4 3 4" />
                    <line x1="16" y1="17" x2="16" y2="22" />
                  </svg>
                </div>
              </div>
              <div className="tl-right">
                <p className="tl-time">12:00 น.</p>
                <p className="tl-event">ขอเชิญแขกผู้มีเกียรติร่วมรับประทานอาหารกลางวัน</p>
                <p className="tl-sub">ร่วมกันอย่างอบอุ่น</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ════ GALLERY ════ */}
      <div className="ruled" />
      <div id="gallery" style={{ background: 'var(--white)', padding: '40px 0 3px' }}>
        <div className="section" style={{ paddingBottom: 24 }} />
        <div className="gallery-bg">
          <div className="gallery-grid">
            {GALLERY_PHOTOS.map((src) => (
              <div key={src} className="g-cell" onClick={() => openLb(src)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" />
                <div className="g-overlay" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ════ MAP ════ */}
      <section className="map-section" id="location">
        <div className="map-inner">
          <span className="sec-tag" style={{ display: 'block', textAlign: 'center', marginBottom: 8 }}>
            Location
          </span>
          <h2 className="sec-title" style={{ textAlign: 'center', marginBottom: 36 }}>
            แผนที่
            <br />
            <em>การเดินทาง</em>
          </h2>
          <div className="map-layout">
            <div className="map-left">
              <div>
                <div className="map-pin-icon">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                <div className="map-title">สีวลี บางนา กม.13</div>
                <div className="map-divider" />
                <div className="map-addr">
                  495/9 ซ.1 หมู่บ้านสีวลี
                  <br />
                  บางนา-ตราด กม.13
                  <br />
                  บางนา กรุงเทพมหานคร
                </div>
              </div>
              <a
                className="map-btn"
                href="https://maps.app.goo.gl/G1PuVRrTyUs8u6pZ8?g_st=ic"
                target="_blank"
                rel="noopener"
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
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                เปิดแผนที่
              </a>
            </div>
            <iframe
              className="map-frame"
              src="https://maps.google.com/maps?q=Siwalee+Bangna+km+13&output=embed&z=15"
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>

      {/* ════ FOOTER ════ */}
      <footer className="footer">
        <div className="footer-bg" style={{ backgroundImage: "url('/img/p11.jpg')" }} />
        <div className="footer-content">
          <span className="footer-script">สาธุ</span>
          <p className="footer-text">
            ขอเชิญท่านและครอบครัว
            <br />
            ร่วมอนุโมทนาบุญขึ้นบ้านใหม่
            <br />
            เป็นมิ่งมงคลแก่บ้านและครอบครัว
          </p>
        </div>
      </footer>

      {/* Lightbox */}
      <div
        className={`lightbox${lbIdx !== null ? ' open' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeLb();
        }}
      >
        <button className="lb-close" onClick={closeLb}>
          ✕
        </button>
        <button className="lb-prev" onClick={() => stepLb(-1)}>
          ‹
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lbIdx !== null ? ALL_PHOTOS[lbIdx] : undefined} alt="" />
        <button className="lb-next" onClick={() => stepLb(1)}>
          ›
        </button>
      </div>
    </>
  );
}
