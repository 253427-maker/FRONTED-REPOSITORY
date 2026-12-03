import { getAdminKey } from "../storage/adminKey";
import type {
  ArchiveResponse,
  DocumentCreatePayload,
  DocumentCreateResponse,
  DocumentDetail,
  DocumentUpdatePayload,
  DocumentUpdateResponse,
  PublishResponse,
  TemplateListResponse,
} from "../types/cms";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000";
const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            const loc = Array.isArray((item as { loc?: unknown[] }).loc)
              ? (item as { loc: unknown[] }).loc.slice(1).join(".")
              : "";
            return loc ? `${loc}: ${String((item as { msg: unknown }).msg)}` : String((item as { msg: unknown }).msg);
          }
          return JSON.stringify(item);
        })
        .join(" | ");
    }
  }
  return `Error del servidor (HTTP ${status}).`;
}

export interface ApiResult<T> {
  data: T;
  status: number;
}

async function requestWithStatus<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const adminKey = getAdminKey();
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(adminKey ? { "X-API-Key": adminKey } : {}),
        ...(init.headers || {}),
      },
    });

    if (res.status === 204) {
      return { data: undefined as T, status: res.status };
    }

    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) {
        throw new ApiError(
          401,
          "Falta o es incorrecta la clave de acceso (X-API-Key). Ingrésala en la barra superior."
        );
      }
      throw new ApiError(res.status, extractErrorMessage(data, res.status));
    }
    return { data: data as T, status: res.status };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(408, "La petición excedió el tiempo de espera (10 s). Intenta de nuevo.");
    }
    throw new ApiError(0, "No fue posible conectar con el servidor de la API.");
  } finally {
    window.clearTimeout(timer);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const result = await requestWithStatus<T>(path, init);
  return result.data;
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// 1. GET /api/v1/templates
export function fetchTemplates(params?: {
  target_type?: string;
  cursor?: string;
  limit?: number;
}): Promise<TemplateListResponse> {
  const query = new URLSearchParams();
  if (params?.target_type) query.set("target_type", params.target_type);
  if (params?.cursor) query.set("cursor", params.cursor);
  if (params?.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  return request<TemplateListResponse>(`/api/v1/templates${qs ? `?${qs}` : ""}`);
}

// 2. POST /api/v1/documents
export function createDocument(
  payload: DocumentCreatePayload,
  idempotencyKey: string
): Promise<DocumentCreateResponse> {
  return request<DocumentCreateResponse>("/api/v1/documents", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

// 3. GET /api/v1/documents/{document_id}
export function fetchDocument(documentId: string): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/v1/documents/${encodeURIComponent(documentId)}`);
}

// 4. PUT /api/v1/documents/{document_id}
export function updateDocument(
  documentId: string,
  payload: DocumentUpdatePayload
): Promise<ApiResult<DocumentUpdateResponse>> {
  return requestWithStatus<DocumentUpdateResponse>(
    `/api/v1/documents/${encodeURIComponent(documentId)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

// 5. POST /api/v1/documents/{document_id}/publish
export function publishDocument(
  documentId: string,
  overrideReviewWarnings: boolean,
  idempotencyKey: string
): Promise<ApiResult<PublishResponse>> {
  return requestWithStatus<PublishResponse>(
    `/api/v1/documents/${encodeURIComponent(documentId)}/publish`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ override_review_warnings: overrideReviewWarnings }),
    }
  );
}

// 6. POST /api/v1/documents/{document_id}/archive
export function archiveDocument(
  documentId: string,
  idempotencyKey: string
): Promise<ArchiveResponse> {
  return request<ArchiveResponse>(`/api/v1/documents/${encodeURIComponent(documentId)}/archive`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

// 7. DELETE /api/v1/documents/{document_id}
export function deleteDocument(documentId: string): Promise<void> {
  return request<void>(`/api/v1/documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  });
}
