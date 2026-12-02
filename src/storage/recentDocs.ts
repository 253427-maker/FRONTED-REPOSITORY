import type { RecentDocumentEntry } from "../types/cms";

const STORAGE_KEY = "cms_mvp_recent_documents_v1";

export function loadRecentDocuments(): RecentDocumentEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as RecentDocumentEntry[];
  } catch {
    return [];
  }
}

export function upsertRecentDocument(entry: RecentDocumentEntry): void {
  const list = loadRecentDocuments().filter((item) => item.document_id !== entry.document_id);
  const next = [entry, ...list].slice(0, 30);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function removeRecentDocument(documentId: string): RecentDocumentEntry[] {
  const next = loadRecentDocuments().filter((item) => item.document_id !== documentId);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
