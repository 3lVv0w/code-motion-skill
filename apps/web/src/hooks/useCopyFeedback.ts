'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useCopyFeedback(resetMs = 1600) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copy = useCallback(
    async (key: string, text: string) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setCopiedKey(null);
        }, resetMs);
      } catch {
        setCopiedKey(null);
      }
    },
    [resetMs]
  );

  return { copiedKey, copy };
}
