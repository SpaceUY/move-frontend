import { randomUUID } from "node:crypto";

import type { MyPlanningFileDto, StaffPlanningFileDto } from "@/lib/api/types";

import { failure, type FakeResponse, UNAUTHENTICATED_RESPONSE } from "./fake-checkout";
import { DEFAULT_OWNER, isStaffScenario } from "./scenarios";

interface RequestContext {
  scenario: string;
  owner: string;
  body: unknown;
  params: string[];
}

interface Route {
  method: string;
  pattern: RegExp;
  staffOnly: boolean;
  respond: (context: RequestContext) => FakeResponse;
}

const API_PREFIX = "/api/v1";
// `staff-clients-planning` signs in the staff on a client's record with no planning PDF yet;
// `planning` signs in a client with three of them. Any other scenario gets no planning routes.
export const PLANNING_SCENARIOS: readonly string[] = ["staff-clients-planning", "planning"];
const STAFF_NAME = "Lucía Gómez";
const MAX_FILE_BYTES = 1024 * 1024;
const PDF_TYPE = "application/pdf";

const PLANNING_FILE_REQUIRED = failure(400, "PLANNING_FILE_REQUIRED", "Elegí un PDF.");
const PLANNING_FILE_TOO_LARGE = failure(413, "PLANNING_FILE_TOO_LARGE", "El PDF pesa más de 1 MB.");
const PLANNING_FILE_NOT_PDF = failure(415, "PLANNING_FILE_NOT_PDF", "Solo se pueden subir archivos PDF.");
const PLANNING_FILE_NOT_FOUND = failure(404, "PLANNING_FILE_NOT_FOUND", "La planificación no existe.");
const FORBIDDEN = failure(403, "FORBIDDEN", "No tenés permiso para hacer esto.");

// Newest first, as the API sends them.
const CLIENT_FILES: MyPlanningFileDto[] = [
  {
    id: "planning-bloque-5",
    title: "Bloque 5 · Potencia",
    description: "Semanas 1 a 4. Foco en saltos y trabajo de velocidad.",
    createdAt: "2026-12-01T15:00:00.000Z",
  },
  {
    id: "planning-sin-titulo",
    title: null,
    description: null,
    createdAt: "2026-10-06T15:00:00.000Z",
  },
  {
    id: "planning-bloque-4",
    title: "Bloque 4 · Fuerza",
    description: "Base de fuerza máxima.",
    createdAt: "2026-08-04T15:00:00.000Z",
  },
];

function readFileField(body: unknown): { size: number; type: string } | null {
  if (typeof body !== "object" || body === null || !("file" in body)) return null;
  const file = body.file;
  if (typeof file !== "object" || file === null || !("size" in file) || !("type" in file)) return null;
  return typeof file.size === "number" && typeof file.type === "string" ? { size: file.size, type: file.type } : null;
}

function readText(body: unknown, key: string): string | null {
  if (typeof body !== "object" || body === null || !(key in body)) return null;
  const value: unknown = Reflect.get(body, key);
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

// Handles the planning PDFs of the contract: what staff lists, uploads and deletes for a client, and what the client reads.
// Each owner gets its own copy, so tests running in parallel do not see each other's.
export function createPlanningStore(): {
  handle(method: string, url: URL, scenario: string | null, body: unknown, owner?: string): Promise<FakeResponse | null>;
} {
  const staffFiles = new Map<string, StaffPlanningFileDto[]>();

  function filesOf(owner: string, clientId: string): StaffPlanningFileDto[] {
    return staffFiles.get(`${owner}:${clientId}`) ?? [];
  }

  function listForStaff({ owner, params }: RequestContext): FakeResponse {
    return { status: 200, body: { items: filesOf(owner, params[0]), canUpload: true } };
  }

  function upload({ owner, params, body }: RequestContext): FakeResponse {
    const file = readFileField(body);
    if (!file) return PLANNING_FILE_REQUIRED;
    if (file.size > MAX_FILE_BYTES) return PLANNING_FILE_TOO_LARGE;
    if (file.type !== PDF_TYPE || file.size === 0) return PLANNING_FILE_NOT_PDF;

    const created: StaffPlanningFileDto = {
      id: `planning-${randomUUID()}`,
      title: readText(body, "title"),
      description: readText(body, "description"),
      createdAt: new Date().toISOString(),
      uploadedByName: STAFF_NAME,
    };
    staffFiles.set(`${owner}:${params[0]}`, [created, ...filesOf(owner, params[0])]);
    return { status: 201, body: created };
  }

  function remove({ owner, params }: RequestContext): FakeResponse {
    const [clientId, id] = params;
    const files = filesOf(owner, clientId);
    if (!files.some((file) => file.id === id)) return PLANNING_FILE_NOT_FOUND;
    staffFiles.set(
      `${owner}:${clientId}`,
      files.filter((file) => file.id !== id),
    );
    return { status: 204, body: null };
  }

  function listForClient(): FakeResponse {
    return { status: 200, body: { items: CLIENT_FILES } };
  }

  const routes: Route[] = [
    { method: "GET", pattern: /^\/staff\/clients\/([^/]+)\/planning$/, staffOnly: true, respond: listForStaff },
    { method: "POST", pattern: /^\/staff\/clients\/([^/]+)\/planning$/, staffOnly: true, respond: upload },
    { method: "DELETE", pattern: /^\/staff\/clients\/([^/]+)\/planning\/([^/]+)$/, staffOnly: true, respond: remove },
    { method: "GET", pattern: /^\/me\/planning$/, staffOnly: false, respond: listForClient },
  ];

  return {
    async handle(method, url, scenario, body, owner = DEFAULT_OWNER) {
      if (!url.pathname.startsWith(`${API_PREFIX}/`)) return null;
      const path = url.pathname.slice(API_PREFIX.length);

      for (const route of routes) {
        const match = route.pattern.exec(path);
        if (route.method !== method || !match) continue;
        if (!scenario) return UNAUTHENTICATED_RESPONSE;
        if (!PLANNING_SCENARIOS.includes(scenario)) return null;
        if (route.staffOnly !== isStaffScenario(scenario)) return FORBIDDEN;
        return route.respond({ scenario, owner, body, params: match.slice(1) });
      }
      return null;
    },
  };
}
