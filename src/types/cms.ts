export type DocumentStatus = "BORRADOR" | "EN_REVISION" | "PUBLICADO" | "ARCHIVADO";

export interface MetadataContractItem {
  field_key: string;
  expected_type: string;
  is_required: boolean;
}

export interface TemplateItem {
  template_id: string;
  name: string;
  target_type: string;
  is_default: boolean;
  allow_published_edit: boolean;
  metadata_contract: MetadataContractItem[];
  layout_structure: Record<string, unknown>;
}

export interface TemplateListResponse {
  items: TemplateItem[];
  next_cursor?: string | null;
}

export interface CanvasBlock {
  block_id?: string;
  block_type: string;
  order_index: number;
  content_payload: Record<string, unknown>;
  style_config?: Record<string, unknown> | null;
}

export interface FrozenTemplate {
  layout_structure: Record<string, unknown>;
  metadata_contract: MetadataContractItem[];
  allow_published_edit: boolean;
}

export interface LatestReview {
  report_id: string;
  findings: Array<Record<string, unknown>>;
  audited_at: string;
}

export interface DocumentDetail {
  document_id: string;
  title: string;
  slug: string;
  content_type: string;
  status: DocumentStatus;
  template_id: string;
  frozen_template?: FrozenTemplate | null;
  metadata_values?: Record<string, unknown> | null;
  canvas_blocks: CanvasBlock[];
  latest_review?: LatestReview | null;
  updated_at: string;
  published_at?: string | null;
}

export interface DocumentCreatePayload {
  title: string;
  slug: string;
  content_type: string;
  template_id: string;
  metadata_values?: Record<string, unknown>;
  canvas_blocks: CanvasBlock[];
}

export interface DocumentCreateResponse {
  document_id: string;
  status: DocumentStatus;
  slug: string;
  template_id: string;
  updated_at: string;
}

export interface DocumentUpdatePayload {
  title: string;
  slug: string;
  template_id?: string;
  metadata_values?: Record<string, unknown>;
  canvas_blocks: CanvasBlock[];
}

export interface DocumentUpdateResponse {
  document_id: string;
  status: DocumentStatus;
  updated_at: string;
  recompilation_triggered: boolean;
}

export interface PublishResponse {
  document_id: string;
  status: DocumentStatus;
  frozen_template: FrozenTemplate;
  published_at: string;
}

export interface ArchiveResponse {
  document_id: string;
  status: DocumentStatus;
  updated_at: string;
}

export interface RecentDocumentEntry {
  document_id: string;
  title: string;
  slug: string;
  content_type: string;
  status: DocumentStatus;
  updated_at: string;
}

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  BORRADOR: "Borrador",
  EN_REVISION: "En revisión",
  PUBLICADO: "Publicado",
  ARCHIVADO: "Archivado",
};
