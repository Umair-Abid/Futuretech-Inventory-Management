"use client";

import { cn } from "@/components/lib/utils";

export function Checkbox({
  checked,
  onCheckedChange,
  className,
  id,
}: {
  id?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  className?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "h-5 w-5 rounded-md border grid place-items-center transition-colors",
        checked ? "bg-primary border-primary text-primary-foreground" : "bg-background",
        className
      )}
    >
      {checked ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20 6L9 17l-5-5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </button>
  );
}
