import { useEffect, useRef } from 'react';
import { api } from '@/api';
import { useStore, useT } from '@/store/AppStore';

/**
 * Says out loud what just changed at the shared stand: an auto left or returned, a car parked or left, a passenger is waiting.
 * A toast on the page, and a browser notification if it was allowed. It keeps checking in a background tab too.
 */
export default function useStandNews() {
  const t = useT();
  const { slots, actions } = useStore();
  const before = useRef(new Map());
  const words = useRef(t);
  words.current = t;
  const check = useRef(() => {});

  check.current = async () => {
    const stands = await api.stands().catch(() => null);
    if (!stands) return;
    const news = [];
    for (const s of stands) {
      const old = before.current.get(s.laneId);
      before.current.set(s.laneId, s);
      if (!old) continue;
      const say = (key, vars) => news.push(words.current(key, { lane: s.laneName, ...vars }));
      if (s.autosHere < old.autosHere) say('newsAutoLeft', { n: s.autosHere });
      if (s.autosHere > old.autosHere) say('newsAutoCame', { n: s.autosHere });
      if (s.bays.parked < old.bays.parked) say('newsCarLeft');
      if (s.bays.parked > old.bays.parked) say('newsCarParked');
      if (s.waiting > old.waiting) say('newsPassenger');
    }
    if (news.length === 0) return;
    actions.showToast(news.join(' · '));
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('GaliPark', { body: news.join('\n') });
      } catch {
        // some phone browsers only allow notifications from a service worker: the toast is enough there
      }
    }
  };

  useEffect(() => { check.current(); }, [slots]);
  useEffect(() => {
    const id = setInterval(() => check.current(), 3000);
    return () => clearInterval(id);
  }, []);
}
