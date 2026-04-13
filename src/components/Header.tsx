import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

interface Props {
  date?: Date;
  subtitle?: string;
  title?: string;
  backTo?: string | -1;
  showActions?: boolean;
}

export default function Header({ date, subtitle = 'TODAY', title, backTo, showActions = true }: Props) {
  const navigate = useNavigate();
  const profilePhoto = useAppStore((s) => s.profilePhoto);
  const nickname = useAppStore((s) => s.nickname);

  const handleBack = () => {
    if (backTo === -1) navigate(-1);
    else if (typeof backTo === 'string') navigate(backTo);
  };

  return (
    <header className="sticky top-0 z-30 bg-cream/85 backdrop-blur-md">
      <div className="px-6 pt-12 pb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          {backTo !== undefined && (
            <button
              onClick={handleBack}
              className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center shrink-0 active:scale-95 transition shadow-sm"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <div className="min-w-0">
            <p className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">{subtitle}</p>
            {date ? (
              <>
                <h1 className="display text-3xl mt-1 text-ink">
                  {format(date, 'MMMM d', { locale: ko })}
                  <span className="text-sage-400">.</span>
                </h1>
                <p className="text-xs text-ink/50 mt-1">{format(date, 'yyyy년 EEEE', { locale: ko })}</p>
              </>
            ) : (
              <h1 className="display text-2xl mt-1 text-ink truncate">
                {title}<span className="text-sage-400">.</span>
              </h1>
            )}
          </div>
        </div>
        {showActions && (
          <div className="flex gap-2 shrink-0">
            {/* 마이프로필 */}
            <Link to="/profile">
              <button className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center overflow-hidden active:scale-95 transition shadow-sm" title="마이프로필">
                {profilePhoto ? (
                  <img src={profilePhoto} alt="" className="w-full h-full object-cover" />
                ) : nickname ? (
                  <span className="display text-sm text-sage-600">{nickname[0]}</span>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-ink/60">
                    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-7 8-7s8 3 8 7" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            </Link>
            {/* 설정 */}
            <Link to="/settings">
              <button className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center text-ink/60 active:scale-95 transition shadow-sm" title="설정">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.7 1.7 0 008 19.4a1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H2a2 2 0 110-4h.1A1.7 1.7 0 003.6 8a1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H8a1.7 1.7 0 001-1.5V2a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V8a1.7 1.7 0 001.5 1H22a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
                </svg>
              </button>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
