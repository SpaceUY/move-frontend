"use client";

import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { describedBy, Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSnackbar } from "@/components/ui/snackbar";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/errors";
import type { StaffPlanningFileDto } from "@/lib/api/types";
import { cn } from "@/lib/cn";

import {
  formatFileSize,
  formatPlanningDate,
  PLANNING_DESCRIPTION_MAX_LENGTH,
  PLANNING_TITLE_MAX_LENGTH,
} from "../planning-format";
import { NON_JSON_CODE, PLANNING_ERROR_CODES, planningErrorCode, planningErrorMessage } from "./planning-errors";
import { uploadClientPlanning } from "./staff-planning-api";
import {
  fileError,
  fileTooBigError,
  parseUploadPlanning,
  PLANNING_NOT_PDF_ERROR,
  type UploadPlanningValues,
} from "./upload-planning-schema";

type FieldErrors = Partial<Record<keyof UploadPlanningValues, string>>;

const FILE_ID = "upload-planning-file";
const FILE_HELP_ID = `${FILE_ID}-help`;
const FILE_HELP = "Solo PDF, máximo 1 MB.";
const UPLOADED_MESSAGE = "Planificación subida.";
const UPLOAD_FAILED_MESSAGE = "No pudimos subir el PDF. Probá de nuevo en un rato.";

export interface UploadPlanningDialogProps {
  clientId: string;
  clientName: string;
  onUploaded(file: StaffPlanningFileDto): void;
  onClose(): void;
}

export function UploadPlanningDialog({ clientId, clientName, onUploaded, onClose }: UploadPlanningDialogProps) {
  const { showSnackbar } = useSnackbar();
  const [today] = useState(() => formatPlanningDate(new Date().toISOString()));
  const [values, setValues] = useState<UploadPlanningValues>({ title: "", description: "", file: null });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const submitting = useRef(false);

  function setField<K extends "title" | "description">(field: K, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  // The file is checked as soon as it is chosen: a PDF that cannot be uploaded is never sent.
  function chooseFile(file: File | null) {
    setValues((current) => ({ ...current, file }));
    setErrors((current) => ({ ...current, file: file ? fileError(file) : undefined }));
  }

  // The rejections that belong to the file go under it; the dialog stays open with everything typed.
  // A proxy (nginx) can answer 413/415 without JSON (code UNKNOWN): then the HTTP status decides.
  function fileErrorOf(failure: unknown, file: File): string | null {
    const code = planningErrorCode(failure);
    const status = failure instanceof ApiError ? failure.body.statusCode : null;
    const byStatus = code === NON_JSON_CODE;
    if (code === PLANNING_ERROR_CODES.FILE_TOO_LARGE || (byStatus && status === 413)) {
      return fileTooBigError(file.size);
    }
    if (code === PLANNING_ERROR_CODES.FILE_NOT_PDF || (byStatus && status === 415)) {
      return PLANNING_NOT_PDF_ERROR;
    }
    return null;
  }

  function handleFailure(failure: unknown, file: File) {
    submitting.current = false;
    setIsSaving(false);
    const message = fileErrorOf(failure, file);
    if (message) {
      setErrors({ file: message });
      return;
    }
    showSnackbar({ tone: "danger", title: planningErrorMessage(failure, UPLOAD_FAILED_MESSAGE) });
  }

  async function confirm() {
    if (submitting.current) return;
    const result = parseUploadPlanning(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    submitting.current = true;
    setErrors({});
    setIsSaving(true);
    try {
      const uploaded = await uploadClientPlanning(clientId, result.input);
      showSnackbar({ tone: "success", title: UPLOADED_MESSAGE });
      onUploaded(uploaded);
    } catch (failure) {
      handleFailure(failure, result.input.file);
    }
  }

  const titleHelpId = "upload-planning-title-help";
  const { file } = values;

  return (
    <ConfirmDialog
      title="Subir planificación"
      confirmLabel="Subir"
      isBusy={isSaving}
      isConfirmDisabled={Boolean(errors.file)}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    >
      <p className="mt-1 text-sm text-muted">{`Para ${clientName}. La va a ver en su perfil apenas la subas.`}</p>
      <div className="mt-5 space-y-4">
        <div>
          <Input
            label="Título (opcional)"
            name="title"
            autoComplete="off"
            maxLength={PLANNING_TITLE_MAX_LENGTH}
            placeholder="Ej.: Bloque 5 · Potencia"
            aria-describedby={titleHelpId}
            value={values.title}
            onChange={(event) => setField("title", event.target.value)}
            error={errors.title}
          />
          <p id={titleHelpId} className="mt-1.5 text-xs text-muted">
            {`Si lo dejás vacío se muestra "Planificación del ${today}".`}
          </p>
        </div>
        <div>
          <Textarea
            label="Descripción (opcional)"
            name="description"
            rows={3}
            maxLength={PLANNING_DESCRIPTION_MAX_LENGTH}
            className="resize-none"
            placeholder="Ej.: semanas, objetivo del bloque, indicaciones"
            value={values.description}
            onChange={(event) => setField("description", event.target.value)}
            error={errors.description}
          />
          <span className="mt-1 block text-right text-xs tabular-nums text-muted">
            {`${values.description.length} / ${PLANNING_DESCRIPTION_MAX_LENGTH}`}
          </span>
        </div>
        <Field id={FILE_ID} label="Archivo PDF" error={errors.file}>
          <div
            className={cn(
              "mt-2 flex items-center gap-3 rounded border bg-soft px-3.5 py-2.5 text-sm focus-within:border-white",
              errors.file ? "border-danger ring-3 ring-danger/20" : "border-line",
            )}
          >
            {/* The real input stays for the keyboard and screen readers; the label next to it is what is seen. */}
            <input
              id={FILE_ID}
              name="file"
              type="file"
              accept="application/pdf"
              className="peer sr-only"
              aria-invalid={Boolean(errors.file)}
              aria-describedby={describedBy(FILE_ID, errors.file, errors.file ? undefined : FILE_HELP_ID)}
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            />
            <label
              htmlFor={FILE_ID}
              className="cursor-pointer rounded bg-card px-3 py-1.5 text-xs font-medium text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-white"
            >
              Elegir archivo
            </label>
            <span className={cn("truncate", file ? "text-white" : "text-muted")}>
              {file ? file.name : "Ningún archivo elegido"}
            </span>
            {file ? (
              <span className={cn("ml-auto shrink-0 text-xs tabular-nums", errors.file ? "text-danger" : "text-muted")}>
                {formatFileSize(file.size)}
              </span>
            ) : null}
          </div>
          {errors.file ? null : (
            <p id={FILE_HELP_ID} className="mt-1.5 text-xs text-muted">
              {FILE_HELP}
            </p>
          )}
        </Field>
      </div>
    </ConfirmDialog>
  );
}
