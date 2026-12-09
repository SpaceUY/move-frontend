import { unstable_rethrow } from "next/navigation";

import { Card } from "@/components/ui/card";
import type { MyPlanningFileDto } from "@/lib/api/types";

import { getMyPlanning } from "./get-my-planning";
import { MyPlanningCard } from "./my-planning-card";

// A failing API stays inside this card: the page keeps its greeting and the rest of the profile.
// Next's own control-flow errors (redirect, prerender bail-outs) are rethrown untouched.
async function loadPlanning(): Promise<MyPlanningFileDto[] | null> {
  try {
    return (await getMyPlanning()).items;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

export async function MyPlanningSection() {
  const files = await loadPlanning();
  if (!files) return <MyPlanningErrorCard />;
  return <MyPlanningCard files={files} />;
}

export function MyPlanningSkeleton() {
  return (
    <Card aria-busy="true">
      <p className="text-sm text-muted">Cargando tu planificación…</p>
    </Card>
  );
}

function MyPlanningErrorCard() {
  return (
    <Card role="alert">
      <p className="text-sm font-medium">No pudimos cargar tu planificación.</p>
      <p className="mt-1 text-xs text-muted">Probá de nuevo en unos minutos.</p>
    </Card>
  );
}
