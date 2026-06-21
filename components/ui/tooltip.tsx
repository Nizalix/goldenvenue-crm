"use client";

import { useState, useRef, ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

interface HoverTooltipProps {
  text: string;
  children: ReactNode;
}

export function Tooltip({ text, children }: HoverTooltipProps) {
  const [show, setShow] = useState(false);
  const [tooltipCoords, setTooltipCoords] = useState({ x: 0, y: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (show && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      // Position tooltip below the element, centered
      const x = rect.left + rect.width / 2;
      const y = rect.bottom + 8; // 8px margin
      setTooltipCoords({ x, y });
    }
  }, [show]);

  const tooltip = show && text && (
    <div
      className="fixed z-[9999] px-3 py-2 text-sm text-white bg-gray-900 dark:bg-gray-700 rounded-lg shadow-2xl whitespace-normal max-w-xs break-words pointer-events-none -translate-x-1/2"
      style={{ left: tooltipCoords.x, top: tooltipCoords.y }}
      role="tooltip"
    >
      {text}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-700" />
    </div>
  );

  return (
    <>
      <div className="relative inline-block">
        <div
          ref={triggerRef}
          onMouseEnter={() => setShow(true)}
          onMouseLeave={() => setShow(false)}
          onFocus={() => setShow(true)}
          onBlur={() => setShow(false)}
        >
          {children}
        </div>
      </div>
      {typeof document !== 'undefined' && createPortal(tooltip, document.body)}
    </>
  );
}