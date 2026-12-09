"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";

import { formatPlanningDate, planningTitle } from "./planning-format";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** What a row needs. Both the staff and the client DTOs fit it; only staff gets `uploadedByName`. */
export interface PlanningHistoryItem {
  id: string;
  title: string | null;
  description: string | null;
  createdAt: string;
  uploadedByName?: string | null;
}

export interface PlanningHistoryDialogProps {
  title: string;
  /** Already sorted: the first one is the current planning. */
  files: PlanningHistoryItem[];
  onOpen: (id: string) => void;
  onClose: () => void;
  /** The "···" of a row (staff only). */
  renderMenu?: (file: PlanningHistoryItem) => ReactNode;
}

export function PlanningHistoryDialog({ title, files, onOpen, onClose, renderMenu }: PlanningHistoryDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus();
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => !element.closest("[inert]"),
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="flex max-h-[min(640px,90vh)] w-full max-w-[640px] flex-col rounded border border-line-strong bg-card"
      >
        <div className="border-b border-line px-6 pb-4 pt-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={`${id}-title`} className="font-display text-[22px] font-extrabold">
                {title}
              </h2>
              <p className="mt-1.5 text-[13px] text-muted">{files.length} PDF · el más nuevo arriba</p>
            </div>
            <button
              type="button"
              data-autofocus=""
              onClick={onClose}
              aria-label="Cerrar"
              className="flex size-11 items-center justify-center text-xl leading-none text-muted hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>

        <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
          {files.map((file, index) => (
            // The "···" menu opens below its button and the list scrolls, so the last row needs room for it or it gets cut.
            <li key={file.id} className={cn("flex items-start gap-4 py-4", renderMenu && "last:pb-14")}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{planningTitle(file)}</span>
                  {index === 0 ? <StatusBadge label="Actual" tone="success" /> : null}
                </div>
                {file.description ? (
                  <p className="mt-1 text-sm leading-relaxed text-muted">{file.description}</p>
                ) : null}
                <p className="mt-1.5 text-xs text-muted">
                  {formatPlanningDate(file.createdAt)}
                  {file.uploadedByName ? ` · subido por ${file.uploadedByName}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-start gap-2">
                <Button type="button" variant="secondary" size="sm" touchTarget onClick={() => onOpen(file.id)}>
                  Ver PDF ↗
                </Button>
                {renderMenu?.(file)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
