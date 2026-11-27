'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useOwner } from '@/lib/useOwner';
import { useTheme } from '@/lib/theme';
import { signIn, signOut } from 'next-auth/react';

interface Props {
  onNewPost: () => void;
}

export default function BottomNav({ onNewPost }: Props) {
  const pathname = usePathname();
  const { isOwner, user } = useOwner();
  const { theme, toggle } = useTheme();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    let composeOpen = false;
    let timer: ReturnType<typeof setTimeout>;
    const KEYBOARD_FIELD =
      'textarea, [contenteditable="true"], input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit]):not([type=hidden])';
    const isField = (el: EventTarget | null) => !!(el as Element | null)?.matches?.(KEYBOARD_FIELD);

    // iOS 26 Safari: 키보드를 닫아도 visualViewport.offsetTop이 0으로 안 돌아와 fixed 하단바가
    // 화면 중간에 뜨는 버그 → 어떤 입력칸이든 키보드가 다 내려간 뒤 레이아웃을 강제 재계산
    function settle() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (isField(document.activeElement)) return; // 다른 입력칸으로 옮겨가 키보드가 아직 열려 있음
        const y = window.scrollY;
        document.body.style.display = 'none';
        void document.body.offsetHeight;
        document.body.style.display = '';
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        composeOpen = false;
        setKeyboardOpen(false);
      }, 350);
    }
    function onOpen() { composeOpen = true; clearTimeout(timer); setKeyboardOpen(true); }
    function onClose() { if (composeOpen) settle(); }
    function onFocusOut(e: FocusEvent) { if (isField(e.target)) settle(); }

    window.addEventListener('compose-keyboard-open', onOpen);
    window.addEventListener('compose-keyboard-close', onClose);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('compose-keyboard-open', onOpen);
      window.removeEventListener('compose-keyboard-close', onClose);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  if (keyboardOpen) return null;

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex justify-center">
      <div className="w-full max-w-[598px] bg-white/90 dark:bg-black/90 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800/60 flex items-stretch pb-safe">
        <Link
          href="/"
          className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px]
            ${pathname === '/' ? 'text-sky-500' : 'text-zinc-400 dark:text-zinc-500'}`}
        >
          {pathname === '/' ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          )}
          <span className="text-[10px] font-medium">홈</span>
        </Link>

        {/* Owner: 기록 button / Non-owner: sign-in or profile */}
        {isOwner ? (
          <button
            onClick={onNewPost}
            className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px] text-zinc-400 dark:text-zinc-500 hover:text-sky-500"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="16"/>
              <line x1="8" y1="12" x2="16" y2="12"/>
            </svg>
            <span className="text-[10px] font-medium">기록</span>
          </button>
        ) : user ? (
          <button
            onClick={() => signOut()}
            className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px] text-zinc-400 dark:text-zinc-500 hover:text-red-400"
            title={user.email ?? '로그아웃'}
          >
            {user.image ? (
              <Image
                src={user.image}
                alt="profile"
                width={24}
                height={24}
                className="w-6 h-6 rounded-full ring-1 ring-zinc-300 dark:ring-zinc-700"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-sky-500 flex items-center justify-center text-white text-[10px] font-bold">
                {(user.name ?? user.email ?? '?')[0].toUpperCase()}
              </div>
            )}
            <span className="text-[10px] font-medium">로그아웃</span>
          </button>
        ) : (
          <button
            onClick={() => signIn('google')}
            className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px] text-zinc-400 dark:text-zinc-500 hover:text-sky-500"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span className="text-[10px] font-medium">로그인</span>
          </button>
        )}

        <Link
          href="/calendar"
          className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px]
            ${pathname === '/calendar' ? 'text-sky-500' : 'text-zinc-400 dark:text-zinc-500'}`}
        >
          {pathname === '/calendar' ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z"/></svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          )}
          <span className="text-[10px] font-medium">캘린더</span>
        </Link>

        <Link
          href="/folders"
          className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px]
            ${pathname.startsWith('/folders') ? 'text-sky-500' : 'text-zinc-400 dark:text-zinc-500'}`}
        >
          {pathname.startsWith('/folders') ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          )}
          <span className="text-[10px] font-medium">폴더</span>
        </Link>

        <Link
          href="/search"
          className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px]
            ${pathname === '/search' ? 'text-sky-500' : 'text-zinc-400 dark:text-zinc-500'}`}
        >
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={pathname === '/search' ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <span className="text-[10px] font-medium">검색</span>
        </Link>

        <button
          onClick={toggle}
          className="flex-1 flex flex-col items-center justify-center py-2.5 gap-1 transition min-h-[52px] text-zinc-400 dark:text-zinc-500 hover:text-sky-500"
        >
          {theme === 'dark' ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          )}
          <span className="text-[10px] font-medium">{theme === 'dark' ? '라이트' : '다크'}</span>
        </button>
      </div>
    </nav>
  );
}
