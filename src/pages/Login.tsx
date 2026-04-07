import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setInfo(null); setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await signIn(email, password);
        if (error) throw error;
      } else {
        const { error } = await signUp(email, password);
        if (error) throw error;
        setInfo('이메일 인증 링크를 확인해주세요!');
      }
    } catch (err: any) {
      setError(err.message ?? '오류가 발생했어요');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col px-7 py-16 bg-cream">
      <div className="flex-1 flex flex-col justify-center">
        <div className="text-[11px] tracking-[0.22em] text-sage-500 font-semibold">CLEARPLATE</div>
        <h1 className="display text-[44px] leading-[1.05] text-ink mt-2">
          {mode === 'signin' ? (
            <>돌아오셨네요<span className="text-sage-400">.</span></>
          ) : (
            <>시작해볼까요<span className="text-sage-400">?</span></>
          )}
        </h1>
        <p className="mt-4 text-[14px] leading-relaxed text-ink/50">
          {mode === 'signin' ? '오늘의 접시를 기록해봐요.' : '이메일로 가입하고 기록을 동기화하세요.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-3">
          <input
            type="email"
            required
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-white rounded-2xl px-5 py-4 text-[14px] border border-black/[0.06] outline-none focus:border-sage-300 transition"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="비밀번호 (6자 이상)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-white rounded-2xl px-5 py-4 text-[14px] border border-black/[0.06] outline-none focus:border-sage-300 transition"
          />

          {error && (
            <div className="text-[12px] text-coral bg-coral/10 rounded-xl px-4 py-3">{error}</div>
          )}
          {info && (
            <div className="text-[12px] text-sage-600 bg-sage-50 rounded-xl px-4 py-3">{info}</div>
          )}

          <button type="submit" disabled={loading} className="btn-primary disabled:opacity-50">
            {loading ? '잠시만요…' : mode === 'signin' ? '로그인' : '가입하기'}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); setInfo(null); }}
          className="mt-5 text-[13px] text-ink/50"
        >
          {mode === 'signin' ? '계정이 없나요? ' : '이미 계정이 있나요? '}
          <span className="text-sage-600 font-semibold">
            {mode === 'signin' ? '가입하기' : '로그인'}
          </span>
        </button>
      </div>
    </div>
  );
}
