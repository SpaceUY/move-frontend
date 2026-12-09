"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/ui/section-label";
import { useSnackbar } from "@/components/ui/snackbar";
import { openReceipt } from "@/features/payments/staff/open-receipt";
import type { MyPlanningFileDto } from "@/lib/api/types";

import { getMyPlanningLink } from "./get-my-planning-link";
import { formatPlanningDate, planningTitle } from "./planning-format";
import { PlanningHistoryDialog } from "./planning-history-dialog";

const OPEN_FAILED_MESSAGE = "No pudimos abrir el PDF. Probá de nuevo.";

export interface MyPlanningCardProps {
  /** Already sorted by the API: the first one is the current planning. */
  files: MyPlanningFileDto[];
}

/** "Mi planificación" in the client's profile: the current PDF, and the older ones behind a link. */
export function MyPlanningCard({ files }: MyPlanningCardProps) {
  const { showSnackbar } = useSnackbar();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const current = files[0];

  async function open(id: string) {
    const opened = await openReceipt(() => getMyPlanningLink(id));
    if (!opened) showSnackbar({ tone: "danger", title: OPEN_FAILED_MESSAGE });
  }

  if (!current) {
    return (
      <Card>
        <SectionLabel>Mi planificación</SectionLabel>
        <div className="mt-4 rounded border border-dashed border-line p-5 text-center">
          <p className="text-sm font-semibold">Todavía no está cargada</p>
          <p className="mt-1.5 text-xs text-muted">Cuando tu profesional la suba, la vas a ver acá.</p>
        </div>
      </Card>
    );
  }

  const previousCount = files.length - 1;

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>Mi planificación</SectionLabel>
        <span className="text-xs text-muted">Actual</span>
      </div>
      <p className="mt-4 font-display text-lg font-extrabold leading-tight">{planningTitle(current)}</p>
      <p className="mt-1 text-xs text-muted">Desde el {formatPlanningDate(current.createdAt)}</p>
      {current.description ? (
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{current.description}</p>
      ) : null}
      <Button type="button" touchTarget fullWidth className="mt-4" onClick={() => void open(current.id)}>
        Ver PDF ↗
      </Button>
      {previousCount > 0 ? (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="inline-flex min-h-11 items-center border-b border-line text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors hover:border-white sm:min-h-0"
          >
            Ver anteriores ({previousCount}) →
          </button>
        </div>
      ) : null}

      {isHistoryOpen ? (
        <PlanningHistoryDialog
          title="Mi planificación"
          files={files}
          onOpen={(id) => void open(id)}
          onClose={() => setIsHistoryOpen(false)}
        />
      ) : null}
    </Card>
  );
}
