"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SectionLabel } from "@/components/ui/section-label";
import { useSnackbar } from "@/components/ui/snackbar";
import { openReceipt } from "@/features/payments/staff/open-receipt";
import type { StaffPlanningFileDto } from "@/lib/api/types";

import { formatPlanningDate, planningTitle } from "../planning-format";
import { PlanningHistoryDialog, type PlanningHistoryItem } from "../planning-history-dialog";
import { PLANNING_ERROR_CODES, planningErrorCode } from "./planning-errors";
import { PlanningMenu } from "./planning-menu";
import { deleteClientPlanning, getClientPlanningLink, listClientPlanning } from "./staff-planning-api";
import { UploadPlanningDialog } from "./upload-planning-dialog";

const UPLOAD_UNAVAILABLE_ID = "client-planning-upload-unavailable";
const UPLOAD_UNAVAILABLE_HELP = "Subir PDF no está disponible todavía.";
const OPEN_FAILED_MESSAGE = "No pudimos abrir el PDF. Probá de nuevo.";
const DELETED_MESSAGE = "Planificación eliminada.";
const DELETE_FAILED_MESSAGE = "No pudimos eliminar la planificación. Probá de nuevo.";

export interface ClientPlanningCardProps {
  clientId: string;
  clientName: string;
}

type Loaded = { files: StaffPlanningFileDto[]; canUpload: boolean };
type Load = { status: "loading" } | { status: "error" } | ({ status: "ready" } & Loaded);

/** "Periodización" in the client's detail: the latest PDF, and what staff can do with the rest. */
export function ClientPlanningCard({ clientId, clientName }: ClientPlanningCardProps) {
  const { showSnackbar } = useSnackbar();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [isUploading, setIsUploading] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<StaffPlanningFileDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPlanning = useCallback(
    () =>
      listClientPlanning(clientId).then(
        (result): Load => ({ status: "ready", files: result.items, canUpload: result.canUpload }),
        (): Load => ({ status: "error" }),
      ),
    [clientId],
  );

  useEffect(() => {
    let isCurrent = true;
    void fetchPlanning().then((next) => {
      if (isCurrent) setLoad(next);
    });
    return () => {
      isCurrent = false;
    };
  }, [fetchPlanning]);

  async function reload() {
    setLoad({ status: "loading" });
    setLoad(await fetchPlanning());
  }

  async function open(id: string) {
    const opened = await openReceipt(() => getClientPlanningLink(clientId, id));
    if (!opened) showSnackbar({ tone: "danger", title: OPEN_FAILED_MESSAGE });
  }

  function updateFiles(change: (files: StaffPlanningFileDto[]) => StaffPlanningFileDto[]) {
    setLoad((current) => (current.status === "ready" ? { ...current, files: change(current.files) } : current));
  }

  function handleUploaded(uploaded: StaffPlanningFileDto) {
    updateFiles((files) => [uploaded, ...files]);
    setIsUploading(false);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setIsDeleting(true);
    try {
      await deleteClientPlanning(clientId, target.id);
      const remaining = load.status === "ready" ? load.files.filter((file) => file.id !== target.id) : [];
      updateFiles(() => remaining);
      if (remaining.length === 0) setIsHistoryOpen(false);
      showSnackbar({ tone: "success", title: DELETED_MESSAGE });
    } catch (failure) {
      if (planningErrorCode(failure) === PLANNING_ERROR_CODES.NOT_FOUND) {
        // Someone else already removed it: show what is really there.
        setIsHistoryOpen(false);
        void reload();
      } else {
        showSnackbar({ tone: "danger", title: DELETE_FAILED_MESSAGE });
      }
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  }

  if (load.status === "loading") {
    return (
      <Card padding="sm">
        <SectionLabel>Periodización</SectionLabel>
        <p role="status" className="mt-4 text-sm text-muted">
          Cargando…
        </p>
      </Card>
    );
  }

  if (load.status === "error") {
    return (
      <Card padding="sm">
        <SectionLabel>Periodización</SectionLabel>
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">No pudimos cargar la planificación.</p>
          <Button type="button" variant="secondary" size="sm" touchTarget onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      </Card>
    );
  }

  const { files, canUpload } = load;
  const latest = files[0];

  return (
    <Card padding="sm">
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>Periodización</SectionLabel>
        {latest ? <span className="text-xs text-muted">{files.length} PDF</span> : null}
      </div>

      {latest ? (
        <div className="mt-4 flex items-start gap-3 rounded border border-line bg-soft p-3.5">
          <div
            aria-hidden="true"
            className="grid h-10 w-8 shrink-0 place-items-center rounded-sm border border-line bg-raised text-[9px] font-semibold text-muted"
          >
            PDF
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{planningTitle(latest)}</p>
            <p className="mt-0.5 text-xs text-muted">Último · subido el {formatPlanningDate(latest.createdAt)}</p>
          </div>
          <button
            type="button"
            onClick={() => void open(latest.id)}
            className="inline-flex min-h-11 shrink-0 items-start pt-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] underline underline-offset-4 sm:min-h-0"
          >
            Ver PDF ↗
          </button>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">Todavía no subiste ninguna planificación</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          touchTarget
          disabled={!canUpload}
          aria-describedby={canUpload ? undefined : UPLOAD_UNAVAILABLE_ID}
          onClick={() => setIsUploading(true)}
        >
          + Subir PDF
        </Button>
        {latest ? (
          <Button type="button" variant="secondary" size="sm" touchTarget onClick={() => setIsHistoryOpen(true)}>
            Ver todas ({files.length})
          </Button>
        ) : null}
      </div>
      {canUpload ? null : (
        <p id={UPLOAD_UNAVAILABLE_ID} className="mt-2 text-xs text-muted">
          {UPLOAD_UNAVAILABLE_HELP}
        </p>
      )}

      {isUploading ? (
        <UploadPlanningDialog
          clientId={clientId}
          clientName={clientName}
          onUploaded={handleUploaded}
          onClose={() => setIsUploading(false)}
        />
      ) : null}

      {/* Hidden while the delete is being confirmed, so only one dialog listens to Escape and Tab at a time. */}
      {isHistoryOpen && files.length > 0 && !pendingDelete ? (
        <PlanningHistoryDialog
          title={`Periodización de ${clientName}`}
          files={files}
          onOpen={(id) => void open(id)}
          onClose={() => setIsHistoryOpen(false)}
          renderMenu={(file: PlanningHistoryItem) => (
            <PlanningMenu
              label={planningTitle(file)}
              onDelete={() => setPendingDelete(files.find((candidate) => candidate.id === file.id) ?? null)}
            />
          )}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title={`¿Eliminar ${planningTitle(pendingDelete)}?`}
          description={`${clientName} deja de verla. No se puede deshacer desde la app.`}
          confirmLabel="Eliminar"
          tone="destructive"
          isBusy={isDeleting}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      ) : null}
    </Card>
  );
}
