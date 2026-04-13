import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useAppStore } from "../store/useAppStore";
import { useSyncedActions } from "../hooks/useSyncedActions";
import {
  useNotificationPermission,
  sendTestNotification,
} from "../hooks/useNotifications";
import InstallGuide from "../components/InstallGuide";

export default function Settings() {
  const navigate = useNavigate();
  const { user, signOut, enabled } = useAuth();
  const { reset, notificationsEnabled, setNotificationsEnabled } =
    useAppStore();
  const { deleteAccount } = useSyncedActions();
  const { permission, request, supported } = useNotificationPermission();
  const [showInstall, setShowInstall] = useState(false);
  const [modal, setModal] = useState<"privacy" | "terms" | "about" | null>(
    null,
  );

  async function handleSignOut() {
    if (signOut) await signOut();
    navigate("/");
  }

  function handleReset() {
    if (
      confirm(
        "정말 모든 로컬 데이터를 삭제할까요?\n(클라우드 데이터는 유지돼요)",
      )
    ) {
      reset();
    }
  }

  async function handleDeleteAccount() {
    if (
      !confirm(
        "정말 회원 탈퇴할까요?\n모든 데이터가 영구적으로 삭제되며 복구할 수 없어요.",
      )
    )
      return;
    if (!confirm("마지막 확인이에요. 정말로 탈퇴하시겠어요?")) return;
    await deleteAccount();
    navigate("/");
  }

  async function handleToggleNotifications() {
    if (!notificationsEnabled) {
      if (permission !== "granted") {
        const result = await request();
        if (result !== "granted") {
          alert("브라우저 알림 권한이 거부되었어요.");
          return;
        }
      }
      setNotificationsEnabled(true);
      setTimeout(() => sendTestNotification(), 500);
    } else {
      setNotificationsEnabled(false);
    }
  }

  return (
    <div className="pb-32 min-h-screen">
      <div className="sticky top-0 z-30 bg-cream/85 backdrop-blur-md">
        <div className="px-6 pt-12 pb-4 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white border border-black/[0.05] grid place-items-center shadow-sm active:scale-95 transition"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M15 18l-6-6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div>
            <div className="text-[11px] tracking-[0.18em] text-sage-500 font-semibold">
              SETTINGS
            </div>
            <h1 className="display text-2xl">
              설정<span className="text-sage-400">.</span>
            </h1>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {supported && (
        <div className="px-6 mt-4 animate-fade-in-up">
          <div className="card">
            <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">
              NOTIFICATIONS
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="display text-lg flex items-center gap-2">
                  <span>🔔</span> 식사 시간 알림
                </div>
                <p className="text-[12px] text-ink/50 mt-0.5 leading-relaxed">
                  아침 8시, 점심 12시, 저녁 7시에 식사 기록 리마인더
                </p>
              </div>
              <button
                onClick={handleToggleNotifications}
                className={`w-12 h-7 rounded-full relative transition shrink-0 ${notificationsEnabled ? "bg-sage-500" : "bg-ink/15"}`}
              >
                <span
                  className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${notificationsEnabled ? "left-[26px]" : "left-0.5"}`}
                />
              </button>
            </div>
            {notificationsEnabled && permission === "granted" && (
              <p className="text-[10px] text-sage-600 mt-2">
                ✓ 앱이 열려 있을 때 알림이 동작해요
              </p>
            )}
            {permission === "denied" && (
              <p className="text-[10px] text-coral mt-2">
                ⚠️ 브라우저 설정에서 권한 허용 필요
              </p>
            )}
          </div>
        </div>
      )}

      {/* Install */}
      <div className="px-6 mt-3 animate-fade-in-up stagger-1">
        <button
          onClick={() => setShowInstall(true)}
          className="w-full card text-left active:scale-[0.99] transition"
        >
          <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-2">
            INSTALL
          </div>
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="display text-lg">앱처럼 설치하기</div>
              <p className="text-[12px] text-ink/50 mt-0.5">
                홈 화면에 추가해서 빠르게 열기
              </p>
            </div>
            <div className="text-2xl">📲</div>
          </div>
        </button>
      </div>

      {/* About */}
      <div className="px-6 mt-3 animate-fade-in-up stagger-2">
        <div className="card !p-0 overflow-hidden">
          <div className="px-5 pt-4 pb-2 text-[11px] tracking-wider text-ink/40 font-semibold">
            ABOUT
          </div>
          <SettingRow
            icon="📖"
            label="앱 소개"
            onClick={() => setModal("about")}
          />
          <SettingRow
            icon="🔒"
            label="개인정보처리방침"
            onClick={() => setModal("privacy")}
          />
          <SettingRow
            icon="📜"
            label="이용약관"
            onClick={() => setModal("terms")}
          />
          <SettingRow
            icon="👩‍💻"
            label="개발자"
            value="이채원 · Sangmyung Univ"
          />
          <SettingRow icon="✨" label="버전" value="0.7" last />
        </div>
      </div>

      {/* Danger zone */}
      <div className="px-6 mt-6 space-y-2 animate-fade-in-up stagger-3">
        <div className="text-[11px] tracking-wider text-ink/40 font-semibold mb-1 px-1">
          계정 관리
        </div>
        <button
          onClick={handleReset}
          className="w-full bg-white rounded-2xl py-4 text-[13px] text-ink/60 border border-black/[0.06] active:scale-[0.99] transition"
        >
          로컬 데이터 초기화
        </button>
        {enabled && user && (
          <>
            <button
              onClick={handleSignOut}
              className="w-full bg-white rounded-2xl py-4 text-[13px] text-ink/60 border border-black/[0.06] active:scale-[0.99] transition"
            >
              로그아웃
            </button>
            <button
              onClick={handleDeleteAccount}
              className="w-full bg-coral/10 rounded-2xl py-4 text-[13px] text-coral font-semibold active:scale-[0.99] transition"
            >
              회원 탈퇴
            </button>
          </>
        )}
      </div>

      <InstallGuide open={showInstall} onClose={() => setShowInstall(false)} />
      {modal && <InfoModal type={modal} onClose={() => setModal(null)} />}
    </div>
  );
}

function SettingRow({
  icon,
  label,
  value,
  onClick,
  last,
}: {
  icon: string;
  label: string;
  value?: string;
  onClick?: () => void;
  last?: boolean;
}) {
  const content = (
    <div
      className={`px-5 py-3.5 flex items-center gap-3 ${!last ? "border-b border-black/[0.04]" : ""}`}
    >
      <span className="text-base">{icon}</span>
      <span className="text-[13px] text-ink/80 flex-1">{label}</span>
      {value && <span className="text-[11px] text-ink/40">{value}</span>}
      {onClick && (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-ink/30"
        >
          <path
            d="M9 18l6-6-6-6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        onClick={onClick}
        className="w-full text-left active:bg-ink/[0.02] transition"
      >
        {content}
      </button>
    );
  }
  return content;
}

function InfoModal({
  type,
  onClose,
}: {
  type: "privacy" | "terms" | "about";
  onClose: () => void;
}) {
  const content = {
    about: {
      title: "앱 소개",
      emoji: "🌱",
      body: `ClearPlate는 매일 먹는 식사 접시(Plate)에서 해로운 영양소를 깨끗하게(Clear) 비워내자는 의미를 담은 위해가능영양소 추적 앱이에요.

주된 목적:
• 나트륨, 당류, 포화지방, 트랜스지방, 콜레스테롤 등 위해가능영양소 섭취 추적
• 과다 섭취 시 발생할 수 있는 질환에 대한 경각심 제공
• 한국인 영양섭취기준 2020에 기반한 균형 잡힌 식단 유도
• 식약처 식품영양성분DB를 통한 정확한 영양 정보

개발 배경:
상명대학교 <식생활과 건강> 교양 수업의 일환으로 제작되었으며, 한국인의 평균 나트륨 섭취량이 권장량의 2배 이상이라는 사실에 주목하여 시작된 프로젝트예요.`,
    },
    privacy: {
      title: "개인정보처리방침",
      emoji: "🔒",
      body: `1. 수집하는 개인정보
• 이메일 주소 (계정 가입 시)
• 성별, 닉네임, 프로필 사진 (선택)
• 식사 기록 데이터

2. 개인정보 이용 목적
• 서비스 제공 및 사용자 식별
• 개인 맞춤 영양 분석
• 여러 기기 간 데이터 동기화

3. 개인정보 보관 기간
• 회원 탈퇴 시 모든 데이터 즉시 삭제
• 로컬 데이터는 브라우저 캐시 삭제 시 함께 삭제됨

4. 제3자 제공
• 식품 정보 조회를 위해 식약처 공공데이터포털 API 이용
• 인증 및 데이터 저장을 위해 Supabase 서비스 이용
• 개인 식별 정보를 제3자에게 제공하지 않음

5. 사용자 권리
• 언제든지 회원 탈퇴 및 데이터 삭제 요청 가능
• 설정 페이지에서 직접 삭제 가능

본 앱은 상업적 서비스가 아닌 학생 프로젝트이며, 광고 및 마케팅에 사용하지 않아요.`,
    },
    terms: {
      title: "이용약관",
      emoji: "📜",
      body: `1. 서비스 개요
ClearPlate는 위해가능영양소 섭취 추적을 위한 비상업적 개인 건강 관리 도구입니다.

2. 이용 제한
• 본 앱이 제공하는 영양 정보는 참고용이며, 의학적 진단이나 치료의 대체가 될 수 없어요.
• 특정 질환이 있는 경우 반드시 의사나 영양사와 상담하세요.
• 임산부, 영유아, 노인의 경우 개별 영양 관리가 필요해요.

3. 데이터 정확성
• 식품 데이터는 식품의약품안전처 공공 DB를 기반으로 해요.
• AI 음식 인식 결과는 참고용이며 정확도에 한계가 있을 수 있어요.
• 사용자는 기록된 데이터를 스스로 검토할 책임이 있어요.

4. 책임 제한
• 본 앱의 사용으로 인한 건강상의 문제에 대해 개발자는 책임지지 않아요.
• 서비스 중단이나 데이터 손실에 대해 보상하지 않아요.

5. 약관 변경
• 본 약관은 사전 고지 없이 변경될 수 있어요.

이 앱을 즐겁게 사용해주세요! 🌿`,
    },
  }[type];

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-cream rounded-t-[32px] p-6 pb-10 max-h-[85vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-ink/10 rounded-full mx-auto mb-5" />
        <div className="text-4xl text-center">{content.emoji}</div>
        <h2 className="display text-2xl text-center mt-2">{content.title}</h2>
        <div className="mt-5 rounded-2xl bg-white p-5 border border-black/[0.04] whitespace-pre-wrap text-[13px] leading-relaxed text-ink/75">
          {content.body}
        </div>
        <button onClick={onClose} className="btn-primary mt-5">
          닫기
        </button>
      </div>
    </div>
  );
}
