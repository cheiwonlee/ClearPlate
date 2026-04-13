import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useAppStore, dailyCalorieTarget } from '../store/useAppStore';
import { useSyncedActions } from '../hooks/useSyncedActions';
import { generateNickname } from '../lib/nickname';

export default function Profile() {
  const navigate = useNavigate();
  const { user, enabled } = useAuth();
  const { gender, nickname, profilePhoto, setProfilePhoto } = useAppStore();
  const { setGender, setNickname } = useSyncedActions();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [editingNickname, setEditingNickname] = useState(false);
  const [tempNickname, setTempNickname] = useState(nickname || '');

  function handleSaveNickname() {
    const trimmed = tempNickname.trim();
    if (trimmed) setNickname(trimmed);
    setEditingNickname(false);
  }

  function handleRandomNickname() {
    const random = generateNickname();
    setTempNickname(random);
    setNickname(random);
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('이미지 크기는 5MB 이하여야 해요');
      return;
    }

    // 리사이즈 후 base64로 저장
    const resized = await resizeImage(file, 400);
    setProfilePhoto(resized);
  }

  function handleRemovePhoto() {
    if (confirm('프로필 사진을 삭제할까요?')) {
      setProfilePhoto(null);
    }
  }

  const displayName = nickname || (user?.email?.split('@')[0]) || '게스트';

  return (
    <div className="pb-32 min-h-screen">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 bg-cream/85 backdrop-blur-md">
        <div className="px-6 pt-12 pb-4 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center shadow-sm active:scale-95 transition">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div>
            <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">MY PROFILE</div>
            <h1 className="display text-2xl">마이프로필<span className="text-sage-400">.</span></h1>
          </div>
        </div>
      </div>

      {/* Photo + Name Hero */}
      <div className="px-6 mt-4 animate-fade-in-up">
        <div className="card flex flex-col items-center text-center relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-sage-100/40 blur-2xl pointer-events-none" />

          {/* Photo */}
          <div className="relative">
            <button
              onClick={() => photoInputRef.current?.click()}
              className="w-28 h-28 rounded-full bg-sage-50 border-4 border-white grid place-items-center overflow-hidden shadow-md active:scale-95 transition"
            >
              {profilePhoto ? (
                <img src={profilePhoto} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="display text-5xl text-sage-600">{displayName[0]?.toUpperCase()}</span>
              )}
            </button>
            <button
              onClick={() => photoInputRef.current?.click()}
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-ink text-cream grid place-items-center shadow-md active:scale-90 transition"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </button>
          </div>
          <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />

          {/* Name */}
          {editingNickname ? (
            <div className="mt-4 w-full flex gap-2">
              <input
                type="text"
                value={tempNickname}
                onChange={(e) => setTempNickname(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveNickname()}
                autoFocus
                placeholder="닉네임"
                className="flex-1 bg-cream rounded-xl px-3 py-2 text-[14px] outline-none border border-sage-200 text-center"
              />
              <button onClick={handleSaveNickname} className="text-[12px] font-semibold text-sage-600 px-3">저장</button>
            </div>
          ) : (
            <h2 className="display text-2xl mt-3">{displayName}</h2>
          )}

          {user?.email && <p className="text-[11px] text-ink/40 mt-1 truncate max-w-full">{user.email}</p>}
          {!user && <p className="text-[11px] text-ink/40 mt-1">게스트 모드</p>}

          <div className="flex gap-2 mt-4 w-full">
            <button
              onClick={() => { setTempNickname(nickname || ''); setEditingNickname(true); }}
              className="flex-1 bg-cream rounded-xl py-2.5 text-[12px] font-semibold text-ink/70 active:scale-[0.98] transition"
            >
              ✏️ 닉네임 변경
            </button>
            <button
              onClick={handleRandomNickname}
              className="flex-1 bg-sage-50 rounded-xl py-2.5 text-[12px] font-semibold text-sage-600 active:scale-[0.98] transition"
            >
              🎲 랜덤 생성
            </button>
          </div>

          {profilePhoto && (
            <button
              onClick={handleRemovePhoto}
              className="mt-2 text-[11px] text-ink/40 underline"
            >
              프로필 사진 삭제
            </button>
          )}
        </div>
      </div>

      {/* Gender */}
      <div className="px-6 mt-3 animate-fade-in-up stagger-1">
        <div className="card">
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-3">성별 / 권장 칼로리</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setGender('female')}
              className={`rounded-2xl p-3 text-left border transition ${
                gender === 'female' ? 'bg-ink text-cream border-ink' : 'bg-white border-black/[0.06]'
              }`}
            >
              <div className={`text-[10px] ${gender === 'female' ? 'text-cream/60' : 'text-ink/40'}`}>FEMALE</div>
              <div className="display text-base">여성</div>
              <div className={`display text-lg ${gender === 'female' ? 'text-sage-300' : 'text-sage-500'}`}>2,000</div>
            </button>
            <button
              onClick={() => setGender('male')}
              className={`rounded-2xl p-3 text-left border transition ${
                gender === 'male' ? 'bg-ink text-cream border-ink' : 'bg-white border-black/[0.06]'
              }`}
            >
              <div className={`text-[10px] ${gender === 'male' ? 'text-cream/60' : 'text-ink/40'}`}>MALE</div>
              <div className="display text-base">남성</div>
              <div className={`display text-lg ${gender === 'male' ? 'text-sage-300' : 'text-sage-500'}`}>2,600</div>
            </button>
          </div>
          <div className="text-[10px] text-ink/40 mt-2">
            현재 설정: 일일 {dailyCalorieTarget(gender).toLocaleString()} kcal
          </div>
        </div>
      </div>

      {/* Auth CTA if guest */}
      {enabled && !user && (
        <div className="px-6 mt-3 animate-fade-in-up stagger-2">
          <button onClick={() => navigate('/login')} className="w-full card text-left active:scale-[0.99] transition flex items-center justify-between">
            <div>
              <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-1">ACCOUNT</div>
              <div className="display text-lg">로그인하기</div>
              <p className="text-[11px] text-ink/50 mt-0.5">여러 기기 간 데이터 동기화</p>
            </div>
            <span className="text-2xl">🔑</span>
          </button>
        </div>
      )}
    </div>
  );
}

async function resizeImage(file: File, maxDim: number): Promise<string> {
  const img = new Image();
  const url = URL.createObjectURL(file);
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);
  return canvas.toDataURL('image/jpeg', 0.85);
}
