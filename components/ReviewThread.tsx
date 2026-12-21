'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import ImageLightbox from '@/components/ImageLightbox';

// 새 X 복사 형식 머리글: 이름·@핸들·(·)·날짜 줄이 순서·빈 줄 상관없이 모여 있고 날짜로 끝남.
// 링크째 복사되면 [텍스트](URL) → 텍스트로 보고 판단. 머리글이면 다음 줄 index, 아니면 0
const HEADER_DATE = /^(?:\d{4}년 )?\d{1,2}월 \d{1,2}일$|^[A-Z][a-z]{2} \d{1,2}(?:, \d{4})?$|^\d{1,2} [A-Z][a-z]{2}(?: \d{4})?$|^\d+(?:초|분|시간|[smh])$/;
const HEADER_HANDLE = /^@\w{1,30}$/;

function headerEnd(lines: string[], i: number): number {
  let names = 0, handles = 0, seen = 0;
  for (let j = i; j < lines.length && seen < 6; j++) {
    const l = lines[j].trim().replace(/^\[([^\]]*)\]\([^)]*\)$/, '$1');
    if (!l) { if (seen === 0) return 0; continue; }
    seen++;
    if (HEADER_DATE.test(l)) return handles > 0 && seen >= 2 ? j + 1 : 0;
    if (HEADER_HANDLE.test(l)) handles++;
    else if (l !== '·' && (++names > 1 || l.length > 40)) return 0;
  }
  return 0;
}

function parseBulkThread(raw: string): string[] {
  const lines = raw.split('\n');
  const results: string[] = [];
  let current: string[] = [];
  let i = 0;

  while (i < lines.length) {
    // Detect 4-line Twitter header: Name / @handle / · / date
    const isHeader =
      i + 3 < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('@') &&
      lines[i].trim() !== '·' &&
      lines[i + 1].startsWith('@') &&
      lines[i + 2].trim() === '·' &&
      lines[i + 3].trim() !== '';

    const end = isHeader ? i + 4 : headerEnd(lines, i);
    if (end) {
      const text = current.join('\n').trim();
      if (text) results.push(text);
      current = [];
      i = end;
    } else {
      current.push(lines[i]);
      i++;
    }
  }

  const text = current.join('\n').trim();
  if (text) results.push(text);

  return results;
}

interface Review {
  id: number;
  post_id: number;
  content: string;
  images: string;
  created_at: string;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
}

function parseImages(raw: string): string[] {
  try { return JSON.parse(raw) || []; } catch { return []; }
}

function ReviewImages({ images }: { images: string[] }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (images.length === 0) return null;

  return (
    <>
      {images.length === 1 ? (
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="mt-2 relative w-full rounded-xl overflow-hidden border border-zinc-200/80 dark:border-zinc-800/60 aspect-video bg-zinc-50 dark:bg-zinc-950 cursor-zoom-in block"
        >
          <Image src={images[0]} alt="" fill className="object-cover" />
        </button>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-0.5 rounded-xl overflow-hidden">
          {images.slice(0, 4).map((url, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="relative aspect-square bg-zinc-100 dark:bg-zinc-950 cursor-zoom-in"
            >
              <Image src={url} alt="" fill className="object-cover" />
              {i === 3 && images.length > 4 && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-bold pointer-events-none">
                  +{images.length - 4}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <ImageLightbox
          images={images}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  );
}

interface Props {
  postId: number;
  isOwner: boolean;
}

export default function ReviewThread({ postId, isOwner }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [content, setContent] = useState('');
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Hide BottomNav while soft keyboard is open (works on both iOS and Android)
  useEffect(() => {
    if (!isOwner) return;
    return () => {
      window.dispatchEvent(new CustomEvent('compose-keyboard-close'));
    };
  }, [isOwner]);

  const fetchReviews = useCallback(async () => {
    const res = await fetch(`/api/posts/${postId}/reviews`);
    const data = await res.json();
    setReviews(Array.isArray(data) ? data : []);
  }, [postId]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  function autoResize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    await uploadImages(Array.from(e.target.files ?? []));
  }

  // 클립보드에 이미지가 있으면 후기 사진으로 업로드 (글자 붙여넣기는 그대로)
  function handlePaste(e: React.ClipboardEvent) {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    uploadImages(files);
  }

  async function uploadImages(files: File[]) {
    if (!files.length) return;
    setUploading(true);
    const urls: string[] = [];
    for (const file of files) {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) urls.push(data.url);
      else alert(`업로드 실패: ${data.error ?? '알 수 없는 오류'}`);
    }
    setPendingImages((prev) => [...prev, ...urls]);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleSubmit() {
    if (!content.trim() && pendingImages.length === 0) return;
    setSubmitting(true);
    await fetch(`/api/posts/${postId}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, images: pendingImages }),
    });
    setContent('');
    setPendingImages([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setSubmitting(false);
    fetchReviews();
  }

  async function handleDelete(reviewId: number) {
    if (!confirm('이 후기를 삭제하시겠어요?')) return;
    await fetch(`/api/posts/${postId}/reviews`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewId }),
    });
    fetchReviews();
  }

  async function handleBulkSubmit() {
    const entries = parseBulkThread(bulkText);
    if (!entries.length) return;
    setBulkSubmitting(true);
    for (const entry of entries) {
      await fetch(`/api/posts/${postId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: entry, images: [] }),
      });
    }
    setBulkText('');
    setShowBulk(false);
    setBulkSubmitting(false);
    fetchReviews();
  }

  const hasContent = content.trim().length > 0 || pendingImages.length > 0;

  return (
    <div className={isOwner ? 'pb-24' : 'pb-4'}>
      {reviews.length === 0 && !isOwner && (
        <p className="text-zinc-400 dark:text-zinc-700 text-center py-10 text-sm">아직 후기가 없습니다.</p>
      )}

      {reviews.map((review, idx) => {
        const images = parseImages(review.images);
        const isLast = idx === reviews.length - 1;
        const showLine = !isLast || isOwner;

        return (
          <article key={review.id} className="flex gap-3 px-4 pt-2.5">
            {/* w-10 matches the avatar column width so thread lines stay aligned */}
            <div className="flex flex-col items-center shrink-0 w-10">
              <div className={`w-0.5 bg-zinc-200 dark:bg-zinc-800 ${showLine ? 'flex-1 min-h-full' : 'h-3'}`} />
            </div>

            <div className={`flex-1 min-w-0 pb-2.5 ${isLast && !isOwner ? 'border-b border-zinc-200/80 dark:border-zinc-800/60' : ''}`}>
              <div className="flex items-baseline gap-1.5">
                <span className="text-zinc-900 dark:text-white font-bold text-sm">주인장</span>
                <span className="text-zinc-300 dark:text-zinc-700 text-[13px]">·</span>
                <span className="text-zinc-400 dark:text-zinc-500 text-[13px]">{formatTime(review.created_at)}</span>
                {isOwner && (
                  <button
                    onClick={() => handleDelete(review.id)}
                    className="ml-auto text-zinc-400 dark:text-zinc-700 hover:text-red-500 text-xs transition min-h-[44px] flex items-center pl-3"
                  >
                    삭제
                  </button>
                )}
              </div>

              {review.content && (
                <p className="text-zinc-700 dark:text-[#e7e9ea] text-[15px] leading-relaxed whitespace-pre-wrap mt-0.5">
                  {review.content}
                </p>
              )}

              <ReviewImages images={images} />
            </div>
          </article>
        );
      })}

      {showBulk && (
        /* Mobile: full-screen so keyboard never hides content
           Desktop sm+: centered dialog with backdrop */
        <div className="fixed inset-0 z-50 flex flex-col sm:items-center sm:justify-center sm:bg-black/70 sm:backdrop-blur-sm">
          <div className="flex flex-col w-full h-full sm:h-auto sm:max-w-[598px] sm:max-h-[85dvh] sm:rounded-3xl bg-white dark:bg-zinc-950 overflow-hidden sm:shadow-2xl">

            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-5 h-14 border-b border-zinc-100 dark:border-zinc-800">
              <button
                onClick={() => { setShowBulk(false); setBulkText(''); }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-start text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
              <h2 className="font-bold text-zinc-900 dark:text-white text-[15px]">스레드 일괄 입력</h2>
              <button
                onClick={handleBulkSubmit}
                disabled={bulkSubmitting || parseBulkThread(bulkText).length === 0}
                className="text-sky-500 font-bold text-[15px] disabled:opacity-40 min-h-[44px] px-1 transition hover:text-sky-400"
              >
                {bulkSubmitting ? '...' : `${parseBulkThread(bulkText).length || ''}게시`}
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto flex flex-col">
              <p className="px-5 pt-4 pb-2 text-[13px] text-zinc-400 dark:text-zinc-500">
                트위터 스레드를 그대로 붙여넣으면 트윗별로 나눠서 등록해요.
              </p>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'진진\n@jin0_ojin\n·\nNov 5, 2025\n후기 내용...'}
                className="flex-1 w-full px-5 py-3 bg-transparent text-zinc-900 dark:text-white text-sm resize-none outline-none min-h-[160px] border-t border-zinc-100 dark:border-zinc-800"
              />
              {bulkText.trim() && (() => {
                const parsed = parseBulkThread(bulkText);
                return parsed.length > 0 ? (
                  <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800 shrink-0">
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">{parsed.length}개 항목 인식됨</p>
                    <div className="flex flex-col gap-1.5">
                      {parsed.map((e, i) => (
                        <p key={i} className="text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 rounded-xl px-3 py-2 whitespace-pre-wrap line-clamp-2">
                          {e}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-400 dark:text-zinc-500 shrink-0">
                    트윗 머리글(이름·@핸들·날짜)을 인식하지 못했어요. 트위터에서 복사한 텍스트를 그대로 붙여넣어보세요.
                  </p>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {isOwner && (
        <div className="px-4">
          {/* Thread connector from last review */}
          <div className="flex gap-3">
            <div className="w-10 flex justify-center">
              <div className="w-0.5 h-3 bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </div>

          {/* Compose row — avatar + textarea */}
          <div className="flex gap-3 pt-1">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-400 to-sky-600 flex items-center justify-center text-white text-lg shrink-0 shadow-sm">
              🎭
            </div>

            <div className="flex-1 min-w-0 pt-1.5">
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => { setContent(e.target.value); autoResize(); }}
                onFocus={() => window.dispatchEvent(new CustomEvent('compose-keyboard-open'))}
                onBlur={() => window.dispatchEvent(new CustomEvent('compose-keyboard-close'))}
                onPaste={handlePaste}
                enterKeyHint="enter"
                placeholder={reviews.length === 0 ? '첫 번째 후기를 남겨보세요...' : '스레드에 추가...'}
                rows={2}
                className="w-full bg-transparent outline-none text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 resize-none leading-relaxed text-[17px]"
              />

              {pendingImages.length > 0 && (
                <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
                  {pendingImages.map((url, i) => (
                    <div key={i} className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700">
                      <Image src={url} alt="" fill className="object-cover" />
                      <button
                        type="button"
                        onClick={() => setPendingImages((p) => p.filter((_, j) => j !== i))}
                        className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/70 rounded-full flex items-center justify-center text-white text-xs"
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action bar — media buttons left, 게시 button right */}
          <div className="flex gap-3 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-900">
            <div className="w-10 shrink-0" />
            <div className="flex items-center flex-1 gap-0.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="text-sky-500 hover:bg-sky-500/10 rounded-full w-9 h-9 flex items-center justify-center transition"
                aria-label="사진 첨부"
              >
                {uploading ? (
                  <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                  </svg>
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowBulk(true)}
                className="text-sky-500 hover:bg-sky-500/10 rounded-full w-9 h-9 flex items-center justify-center transition"
                aria-label="일괄 입력"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
                  <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
                </svg>
              </button>

              <div className="flex-1" />

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !hasContent}
                className="bg-sky-500 hover:bg-sky-400 active:bg-sky-600 disabled:opacity-40 text-white font-bold rounded-full px-5 py-2 text-[15px] transition"
              >
                {submitting ? '...' : '게시'}
              </button>
            </div>
          </div>

          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageChange} />
        </div>
      )}
    </div>
  );
}
