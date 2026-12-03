'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { showName } from '@/lib/showName';

interface Post {
  id: number;
  title: string;
  performance_date: string;
  actors?: string;
  price?: number | null;
  casting_board?: string | null;
}

interface ActorRank {
  name: string;
  count: number;
  works: number;
  spent: number;
  topWork: string;
  poster: string | null;
  last: string;
}

function parseActors(raw?: string | null): string[] {
  try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

function formatDate(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
}

// 스레드 → 뒤로가기 시 검색어·선택한 배우를 유지 (새로고침하면 초기화)
let cachedActors: { query: string; selected: string | null; year: number } = { query: '', selected: null, year: new Date().getFullYear() };

export default function ActorsPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(cachedActors.query);
  const [selected, setSelected] = useState<string | null>(cachedActors.selected);

  const [year, setYear] = useState(cachedActors.year);

  useEffect(() => { cachedActors = { query, selected, year }; }, [query, selected, year]);

  const fetchPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/posts');
      const data = await res.json();
      setPosts(Array.isArray(data) ? data : []);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  // 배우 → 출연 기록
  const actorMap = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts) {
      for (const a of parseActors(p.actors)) {
        if (!m.has(a)) m.set(a, []);
        m.get(a)!.push(p);
      }
    }
    return m;
  }, [posts]);

  const years = useMemo(() => posts.map((p) => Number(p.performance_date.slice(0, 4))), [posts]);
  const minYear = years.length ? Math.min(...years) : year;
  const maxYear = years.length ? Math.max(...years) : year;

  // 연도별 출연자 랭킹: 관람 횟수순, 작품 수·지출·자주 본 작품(포스터)·최근 관람일
  const ranking = useMemo<ActorRank[]>(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts) {
      if (!p.performance_date.startsWith(String(year))) continue;
      for (const a of parseActors(p.actors)) {
        if (!m.has(a)) m.set(a, []);
        m.get(a)!.push(p);
      }
    }
    return [...m.entries()].map(([name, list]) => {
      const byWork = new Map<string, Post[]>();
      for (const p of list) {
        const w = showName(p.title);
        if (!byWork.has(w)) byWork.set(w, []);
        byWork.get(w)!.push(p);
      }
      const [topWork, topList] = [...byWork.entries()].sort((a, b) => b[1].length - a[1].length)[0];
      return {
        name,
        count: list.length,
        works: byWork.size,
        spent: list.reduce((s, p) => s + (p.price ?? 0), 0),
        topWork,
        poster: [...topList].reverse().find((p) => p.casting_board)?.casting_board ?? null,
        last: list.reduce((d, p) => (p.performance_date > d ? p.performance_date : d), ''),
      };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'));
  }, [posts, year]);

  const q = query.trim();
  const results = useMemo(() => {
    if (!q) return [];
    return [...actorMap.keys()].filter((n) => n.includes(q)).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [actorMap, q]);

  // ── 배우 상세: 극 이름 + 날짜만, 클릭 시 스레드로 ──
  if (selected) {
    const list = (actorMap.get(selected) ?? []).slice().sort((a, b) => a.performance_date.localeCompare(b.performance_date));
    return (
      <div className="flex flex-col min-h-screen">
        <header className="sticky top-0 z-40 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-zinc-200/60 dark:border-zinc-800/60 px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => setSelected(null)}
            className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition min-w-[44px] min-h-[44px] flex items-center shrink-0"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </button>
          <h1 className="text-zinc-900 dark:text-white font-bold text-[17px] truncate">{selected}</h1>
          <span className="ml-auto text-zinc-400 dark:text-zinc-600 text-sm shrink-0">{list.length}편</span>
        </header>
        <main className="flex-1">
          {list.map((p) => (
            <Link
              key={p.id}
              href={`/post/${p.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-zinc-200/60 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition"
            >
              <span className="text-zinc-900 dark:text-white font-medium truncate">{p.title}</span>
              <span className="text-zinc-400 dark:text-zinc-500 text-[13px] shrink-0">{formatDate(p.performance_date)}</span>
            </Link>
          ))}
        </main>
      </div>
    );
  }

  // ── 검색 ──
  return (
    <div className="flex flex-col min-h-screen">
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-zinc-200/60 dark:border-zinc-800/60 px-4 h-14 flex items-center gap-2">
        <button
          onClick={() => router.back()}
          className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition min-w-[44px] min-h-[44px] flex items-center shrink-0 lg:hidden"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <h1 className="text-zinc-900 dark:text-white font-bold text-[17px]">배우</h1>
      </header>

      <div className="px-4 py-3 border-b border-zinc-200/60 dark:border-zinc-800/60">
        <div className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-900 rounded-full px-4 h-10 border border-zinc-200 dark:border-zinc-800 focus-within:border-sky-400 transition">
          <svg className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="배우 이름 검색"
            className="flex-1 min-w-0 bg-transparent outline-none text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500"
          />
        </div>
      </div>

      <main className="flex-1">
        {loading && <p className="text-zinc-400 dark:text-zinc-600 text-sm text-center py-16">불러오는 중…</p>}

        {!loading && !q && (
          <div className="px-4 py-4 space-y-3">
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setYear((y) => y - 1)}
                disabled={year <= minYear}
                aria-label="이전 연도"
                className="w-10 h-10 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-sky-500 disabled:opacity-30"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <span className="min-w-[96px] h-10 px-5 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center font-bold text-zinc-900 dark:text-white">{year}</span>
              <button
                onClick={() => setYear((y) => y + 1)}
                disabled={year >= maxYear}
                aria-label="다음 연도"
                className="w-10 h-10 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-sky-500 disabled:opacity-30"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>

            {ranking.length === 0 && (
              <p className="text-zinc-400 dark:text-zinc-600 text-sm text-center py-16">{year}년에 기록된 배우가 없어요</p>
            )}

            {ranking.map((r, i) => (
              <button
                key={r.name}
                onClick={() => setSelected(r.name)}
                className="w-full flex gap-3 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition text-left"
              >
                <span className={`w-6 shrink-0 text-lg font-bold tabular-nums ${i < 3 ? 'text-rose-500' : 'text-zinc-700 dark:text-zinc-300'}`}>{i + 1}</span>
                <div className="relative w-14 h-[74px] shrink-0 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                  {r.poster && <Image src={r.poster} alt="" fill sizes="56px" className="object-cover" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-zinc-900 dark:text-white font-bold text-[17px] truncate">{r.name}</span>
                    <span className="text-rose-500 font-extrabold text-xl tabular-nums shrink-0">{r.count}회</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    <span className="tabular-nums">{r.spent > 0 ? `${r.spent.toLocaleString('ko-KR')}원` : ''}</span>
                    <span className="shrink-0">{r.works}작품</span>
                  </div>
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate mt-1">자주 본 작품: {r.topWork}</p>
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400">최근 관람: {r.last.replace(/-/g, '.')}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {!loading && q && results.length === 0 && (
          <p className="text-zinc-400 dark:text-zinc-600 text-sm text-center py-16">"{q}" 검색 결과가 없어요</p>
        )}

        {!loading && results.map((name) => (
          <button
            key={name}
            onClick={() => setSelected(name)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200/60 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition text-left"
          >
            <span className="text-zinc-900 dark:text-white font-medium truncate">{name}</span>
            <span className="text-zinc-400 dark:text-zinc-600 text-sm shrink-0">{actorMap.get(name)!.length}편</span>
          </button>
        ))}
      </main>
    </div>
  );
}
