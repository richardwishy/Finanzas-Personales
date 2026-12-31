import { useCallback, useRef, useState, type TouchEvent } from 'react';
import type { AppTab } from '../types/finance';

const TAB_ORDER: AppTab[] = ['dashboard', 'register', 'ledger', 'monthly', 'excel', 'settings'];

function shouldIgnoreTarget(target: EventTarget | null, boundary: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) {
    return true;
  }

  let el: HTMLElement | null = target;
  while (el && el !== boundary && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      el.scrollWidth > el.clientWidth + 4
    ) {
      return true;
    }
    el = el.parentElement;
  }

  return false;
}

interface SwipeState {
  startX: number;
  startY: number;
  startTime: number;
  axis: 'none' | 'horizontal' | 'vertical';
  active: boolean;
}

export function useSwipeTabs(activeTab: AppTab, onSelectTab: (tab: AppTab) => void) {
  const [dragOffset, setDragOffset] = useState(0);
  const stateRef = useRef<SwipeState>({
    startX: 0,
    startY: 0,
    startTime: 0,
    axis: 'none',
    active: false,
  });

  const onTouchStart = useCallback((e: TouchEvent<HTMLElement>) => {
    // Active only on mobile/tablet (< lg) and single-finger touches
    if (window.innerWidth >= 1024 || e.touches.length !== 1) {
      stateRef.current.active = false;
      return;
    }

    if (shouldIgnoreTarget(e.target, e.currentTarget)) {
      stateRef.current.active = false;
      return;
    }

    const touch = e.touches[0];
    stateRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      axis: 'none',
      active: true,
    };
    setDragOffset(0);
  }, []);

  const onTouchMove = useCallback(
    (e: TouchEvent<HTMLElement>) => {
      const s = stateRef.current;
      if (!s.active || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - s.startX;
      const dy = touch.clientY - s.startY;

      if (s.axis === 'none') {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.35) {
          s.axis = 'horizontal';
        } else {
          s.axis = 'vertical';
          s.active = false;
          setDragOffset(0);
          return;
        }
      }

      if (s.axis === 'horizontal') {
        const currentIndex = TAB_ORDER.indexOf(activeTab);
        const atStartEdge = currentIndex === 0 && dx > 0;
        const atEndEdge = currentIndex === TAB_ORDER.length - 1 && dx < 0;
        // Soft resistance at outer edges; light visual feedback clamped within +-44px
        const damped = atStartEdge || atEndEdge ? dx * 0.18 : dx * 0.35;
        setDragOffset(Math.max(-44, Math.min(44, damped)));
      }
    },
    [activeTab]
  );

  const finishSwipe = useCallback(
    (clientX: number | null, clientY: number | null) => {
      const s = stateRef.current;
      const wasHorizontal = s.active && s.axis === 'horizontal';
      s.active = false;
      s.axis = 'none';
      setDragOffset(0);

      if (!wasHorizontal || clientX === null || clientY === null) return;

      const dx = clientX - s.startX;
      const dy = clientY - s.startY;
      const elapsed = Date.now() - s.startTime;

      const meetsThreshold =
        Math.abs(dx) > Math.abs(dy) * 1.35 &&
        ((Math.abs(dx) >= 56 && elapsed < 700) || Math.abs(dx) >= 90);

      if (!meetsThreshold) return;

      const currentIndex = TAB_ORDER.indexOf(activeTab);
      if (currentIndex === -1) return;

      if (dx < 0 && currentIndex < TAB_ORDER.length - 1) {
        // Swipe left -> next tab
        onSelectTab(TAB_ORDER[currentIndex + 1]);
      } else if (dx > 0 && currentIndex > 0) {
        // Swipe right -> previous tab
        onSelectTab(TAB_ORDER[currentIndex - 1]);
      }
    },
    [activeTab, onSelectTab]
  );

  const onTouchEnd = useCallback(
    (e: TouchEvent<HTMLElement>) => {
      const touch = e.changedTouches[0];
      finishSwipe(touch ? touch.clientX : null, touch ? touch.clientY : null);
    },
    [finishSwipe]
  );

  const onTouchCancel = useCallback(() => {
    finishSwipe(null, null);
  }, [finishSwipe]);

  return {
    swipeHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
    },
    dragOffset,
  };
}
