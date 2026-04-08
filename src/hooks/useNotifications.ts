import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { format } from 'date-fns';
import { MEAL_SLOTS } from '../types';

/**
 * 식사 시간 알림 시스템
 *
 * 제약 사항:
 * - 브라우저 Notification API는 페이지가 열려있을 때만 동작해요
 * - 페이지가 닫힌 상태에서 알림을 보내려면 Service Worker + Push 서버가 필요한데,
 *   이는 별도의 인프라 셋업이 필요해서 이번엔 in-app 리마인더만 구현했어요
 * - PWA로 설치한 경우에는 백그라운드 알림이 가능하지만 iOS에서는 제한적
 *
 * 동작 방식:
 * - 권한 요청 → 페이지가 열려있을 때 정해진 시간(8/12/19시)에 식사 미기록 시 브라우저 알림
 * - 페이지가 닫히면 알림 안 보내짐
 */

const MEAL_TIMES: { hour: number; slot: string; label: string }[] = [
  { hour: 8, slot: 'breakfast', label: '아침' },
  { hour: 12, slot: 'lunch', label: '점심' },
  { hour: 19, slot: 'dinner', label: '저녁' },
];

export function useNotificationPermission() {
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const request = async () => {
    if (!('Notification' in window)) return 'denied';
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  };

  return { permission, request, supported: 'Notification' in window };
}

export function useMealReminders(enabled: boolean) {
  const entries = useAppStore((s) => s.entries);

  useEffect(() => {
    if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return;

    // 매분 체크 (정각 1분 이내에만 발사)
    const checkAndNotify = () => {
      const now = new Date();
      const today = format(now, 'yyyy-MM-dd');

      for (const meal of MEAL_TIMES) {
        if (now.getHours() === meal.hour && now.getMinutes() === 0) {
          // 해당 슬롯에 오늘 기록이 있는지
          const logged = entries.some(
            (e) => e.date === today && e.slot === meal.slot
          );
          if (!logged) {
            new Notification('🍽️ ClearPlate', {
              body: `${meal.label} 식사 시간이에요. 오늘 무엇을 드셨나요?`,
              icon: '/icon.svg',
              tag: `meal-${meal.slot}-${today}`,
            });
          }
        }
      }
    };

    const interval = setInterval(checkAndNotify, 60 * 1000); // 1분마다
    return () => clearInterval(interval);
  }, [enabled, entries]);
}

export function sendTestNotification() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  new Notification('🌱 ClearPlate', {
    body: '알림이 정상적으로 동작해요! 식사 시간에 알려드릴게요.',
    icon: '/icon.svg',
  });
  return true;
}
