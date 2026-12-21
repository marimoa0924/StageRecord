'use client';

// 최신순 ↔ 오래된순 토글 버튼 (홈·폴더 공용)
export default function SortToggle({ old, onToggle }: { old: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="flex items-center gap-1.5 text-sm font-semibold text-sky-500 hover:text-sky-400 transition min-h-[36px] px-1 shrink-0"
    >
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18M6 12h12M10 18h4"/>
      </svg>
      {old ? '오래된순' : '최신순'}
    </button>
  );
}
