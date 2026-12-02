'use client';
import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import ActorInput from '@/components/ActorInput';
import { priceLooksWrong } from '@/lib/postFields';

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

export default function CreatePostModal({ onClose, onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [viewingCount, setViewingCount] = useState(1);
  const [price, setPrice] = useState('');
  const [actors, setActors] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (data.url) {
      setImageUrl(data.url);
    } else {
      alert(`업로드 실패: ${data.error ?? '알 수 없는 오류'}`);
    }
    setUploading(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  }

  // 모달이 열려 있는 동안 클립보드 이미지를 붙여넣으면 캐스팅보드로 업로드 (글자 붙여넣기는 그대로)
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      uploadFile(file);
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  });

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) uploadFile(file);
  }

  async function submit() {
    if (!title || !date) return;
    const priceVal = price === '' ? null : Number(price);
    if (priceLooksWrong(priceVal) && !confirm(`가격 ${priceVal?.toLocaleString('ko-KR')}원이 100원 단위가 아니에요. 잘못 입력한 게 아닌가요?\n그대로 저장할까요?`)) return;
    setSubmitting(true);
    await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        performance_date: date,
        viewing_count: viewingCount,
        casting_board: imageUrl || null,
        price: priceVal,
        actors,
      }),
    });
    setSubmitting(false);
    onCreated();
  }

  const canSubmit = !!title && !!date && !submitting;

  return (
    /* Mobile: full-screen (no overlay movement with keyboard)
       Desktop sm+: centered dialog with backdrop */
    <div
      className="fixed inset-0 z-50 flex flex-col sm:items-center sm:justify-center sm:bg-black/60 sm:backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="flex flex-col w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[92dvh] sm:rounded-2xl sm:shadow-2xl sm:border sm:border-zinc-200 dark:sm:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — always visible, submit button here so keyboard never hides it */}
        <div className="shrink-0 flex items-center justify-between px-5 h-14 border-b border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-start text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
          <h2 className="text-zinc-900 dark:text-white font-bold text-[16px]">공연 기록 추가</h2>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="text-sky-500 font-bold text-[15px] disabled:opacity-40 min-h-[44px] px-1 transition hover:text-sky-400"
          >
            {submitting ? '저장 중…' : '게시'}
          </button>
        </div>

        {/* Scrollable form body */}
        <div className="flex-1 overflow-y-auto">
          <form
            onSubmit={(e) => { e.preventDefault(); submit(); }}
            className="px-5 py-5 space-y-4"
          >
            {/* Title */}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium block mb-1.5 uppercase tracking-wide">극 제목 *</label>
              <input
                className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:border-sky-500 dark:focus:border-sky-500 transition"
                placeholder="뮤지컬 제목을 입력하세요"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            {/* Date — full width */}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium block mb-1.5 uppercase tracking-wide">관람 날짜 *</label>
              <input
                type="date"
                className="w-full h-[46px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 text-zinc-900 dark:text-white focus:outline-none focus:border-sky-500 dark:focus:border-sky-500 transition"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {/* Viewing count — label left, stepper right */}
            <div className="flex items-center justify-between gap-4">
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium uppercase tracking-wide shrink-0">관람 횟수</label>
              <div className="flex items-center h-[42px] w-[148px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden focus-within:border-sky-500 transition shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingCount((v) => Math.max(1, v - 1))}
                  className="w-11 h-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xl transition"
                >−</button>
                <span className="flex-1 text-center text-zinc-900 dark:text-white font-medium">{viewingCount}</span>
                <button
                  type="button"
                  onClick={() => setViewingCount((v) => v + 1)}
                  className="w-11 h-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xl transition"
                >+</button>
              </div>
            </div>

            {/* Price */}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium block mb-1.5 uppercase tracking-wide">관람 가격 (원)</label>
              <input
                type="text"
                inputMode="numeric"
                className="w-full h-[46px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:border-sky-500 transition"
                placeholder="예: 140000 (선택)"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))}
              />
            </div>

            {/* Casting board */}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium block mb-1.5 uppercase tracking-wide">캐스팅보드</label>
              <div
                className={`w-full border border-dashed rounded-xl cursor-pointer transition overflow-hidden ${
                  dragging
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/10'
                    : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-sky-500'
                }`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                {imageUrl ? (
                  <div className="relative w-full aspect-video">
                    <Image src={imageUrl} alt="캐스팅보드" fill className="object-contain" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition flex items-center justify-center">
                      <span className="text-white text-sm font-medium">변경</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-zinc-400 dark:text-zinc-600">
                    <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                      <polyline points="21 15 16 10 5 21"/>
                    </svg>
                    <span className="text-sm">{uploading ? '업로드 중...' : '탭·드래그·붙여넣기로 업로드'}</span>
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </div>

            {/* Actors — 캐스팅보드 아래에 두어 보드를 보며 입력 */}
            <div>
              <label className="text-zinc-500 dark:text-zinc-400 text-xs font-medium block mb-1.5 uppercase tracking-wide">출연 배우</label>
              <ActorInput value={actors} onChange={setActors} />
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
