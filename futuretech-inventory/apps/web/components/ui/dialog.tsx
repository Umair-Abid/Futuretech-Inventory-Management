"use client";

import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

export function Dialog({ open, onOpenChange, title, description, children, footer, className }: DialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <button
        aria-label="Close"
        className="absolute inset-0 bg-black/40"
        onClick={() => onOpenChange(false)}
      />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          className={
            "w-full max-w-lg rounded-2xl border bg-background shadow-xl " +
            (className ?? "")
          }
        >
          {(title || description) && (
            <div className="p-5 border-b">
              {title && <div className="text-lg font-semibold">{title}</div>}
              {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
            </div>
          )}

          <div className="p-5">{children}</div>

          {footer && <div className="p-5 border-t flex items-center justify-end gap-2">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body
  );
}
