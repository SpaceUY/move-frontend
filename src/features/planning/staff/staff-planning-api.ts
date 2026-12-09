import { apiFetchClient, parseJsonOrThrow, throwIfError } from "@/lib/api/client";
import type { ReceiptLinkDto, StaffPlanningFileDto, StaffPlanningListDto } from "@/lib/api/types";

import { CLIENTS_PATH } from "@/features/clients/staff/clients-query";

export interface UploadPlanningInput {
  title: string | null;
  description: string | null;
  file: File;
}

function planningPath(clientId: string): string {
  return `${CLIENTS_PATH}/${encodeURIComponent(clientId)}/planning`;
}

/** The client's PDFs, newest first, and whether this environment can store new ones. */
export async function listClientPlanning(clientId: string): Promise<StaffPlanningListDto> {
  const response = await apiFetchClient(planningPath(clientId));
  return parseJsonOrThrow<StaffPlanningListDto>(response);
}

export async function uploadClientPlanning(clientId: string, input: UploadPlanningInput): Promise<StaffPlanningFileDto> {
  // No Content-Type on purpose: the browser adds the multipart one with its boundary.
  const form = new FormData();
  form.append("file", input.file);
  if (input.title !== null) form.append("title", input.title);
  if (input.description !== null) form.append("description", input.description);
  const response = await apiFetchClient(planningPath(clientId), { method: "POST", body: form });
  return parseJsonOrThrow<StaffPlanningFileDto>(response);
}

export async function deleteClientPlanning(clientId: string, id: string): Promise<void> {
  const response = await apiFetchClient(`${planningPath(clientId)}/${encodeURIComponent(id)}`, { method: "DELETE" });
  await throwIfError(response);
}

/** A short-lived signed link: open it right away, never keep it. */
export async function getClientPlanningLink(clientId: string, id: string): Promise<ReceiptLinkDto> {
  const response = await apiFetchClient(`${planningPath(clientId)}/${encodeURIComponent(id)}/file`);
  return parseJsonOrThrow<ReceiptLinkDto>(response);
}
