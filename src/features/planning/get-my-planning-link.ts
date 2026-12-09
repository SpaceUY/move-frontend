import { apiFetchClient, parseJsonOrThrow } from "@/lib/api/client";
import type { ReceiptLinkDto } from "@/lib/api/types";

/** The client's own planning PDF: a short-lived signed link, open it right away and never keep it. */
export async function getMyPlanningLink(id: string): Promise<ReceiptLinkDto> {
  const response = await apiFetchClient(`/api/v1/me/planning/${encodeURIComponent(id)}/file`);
  return parseJsonOrThrow<ReceiptLinkDto>(response);
}
