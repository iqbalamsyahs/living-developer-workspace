"use client";

import { useEffect, useRef, useState } from "react";

/** Clipboard copy with a 2 s "copied" flag. A blocked clipboard leaves the flag false; callers keep a non-copy path (e.g. mailto). */
export function useCopy(): { copied: boolean; copy: (text: string) => Promise<void> } {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: nothing to flag.
    }
  };
  return { copied, copy };
}
