import { parseJsonOrThrow } from "@/lib/api/client";
import { apiFetchServer } from "@/lib/api/server";
import type { MyPlanningListDto } from "@/lib/api/types";

// Server-side only: apiFetchServer forwards the client's session cookies.
export async function getMyPlanning(): Promise<MyPlanningListDto> {
  const response = await apiFetchServer("/api/v1/me/planning");
  return parseJsonOrThrow<MyPlanningListDto>(response);
}
