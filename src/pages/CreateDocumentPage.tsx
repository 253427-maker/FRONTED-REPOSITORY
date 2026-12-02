import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError, createDocument, fetchTemplates, generateIdempotencyKey } from "../api/client";
import { CanvasBlocksEditor } from "../components/CanvasBlocksEditor";
import { MetadataFields } from "../components/MetadataFields";
import { upsertRecentDocument } from "../storage/recentDocs";
import type { CanvasBlock, TemplateItem } from "../types/cms";
import ui from "../styles/ui.module.css";
import styles from "./CreateDocumentPage.module.css";

export function CreateDocumentPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTplId = searchParams.get("template_id") ?? "";

  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [templateId, setTemplateId] = useState(initialTplId);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [canvasBlocks, setCanvasBlocks] = useState<CanvasBlock[]>([
    { block_type: "HEADING", order_index: 1, content_payload: { text: "" } },
  ]);
  const [metadataValues, setMetadataValues] = useState<Record<string, unknown>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; slug?: string }>({});

  // Se conserva la misma Idempotency-Key mientras no cambie el intento
  const idemKeyRef = useRef<string>(generateIdempotencyKey());

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingTemplates(true);
      setLoadError("");
      try {
        const res = await fetchTemplates({ limit: 50 });
        if (!active) return;
        setTemplates(res.items);
        if (res.items.length > 0) {
          const matched = res.items.find((t) => t.template_id === initialTplId);
          const fallback = res.items.find((t) => t.is_default) ?? res.items[0];
          setTemplateId((matched ?? fallback).template_id);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof ApiError ? err.detail : "No se pudieron cargar las plantillas.");
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [initialTplId]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.template_id === templateId) ?? null,
    [templates, templateId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;

    const nextErrors: { title?: string; slug?: string } = {};
    if (title.trim().length < 5) {
      nextErrors.title = "El título debe tener al menos 5 caracteres.";
    }
    if (!slug.trim()) {
      nextErrors.slug = "Ingresa un slug para el documento.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    setSubmitError("");
    setSubmitting(true);

    try {
      const created = await createDocument(
        {
          title: title.trim(),
          slug: slug.trim(),
          content_type: selectedTemplate.target_type,
          template_id: selectedTemplate.template_id,
          metadata_values: Object.keys(metadataValues).length > 0 ? metadataValues : undefined,
          canvas_blocks: canvasBlocks,
        },
        idemKeyRef.current
      );

      upsertRecentDocument({
        document_id: created.document_id,
        title: title.trim(),
        slug: created.slug,
        content_type: selectedTemplate.target_type,
        status: created.status,
        updated_at: created.updated_at,
      });

      navigate(`/documents/${encodeURIComponent(created.document_id)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFieldErrors({ slug: "Este slug ya está registrado. Prueba con otro nombre." });
      }
      setSubmitError(err instanceof ApiError ? err.detail : "Error al crear el borrador.");
      if (!(err instanceof ApiError && (err.status === 0 || err.status === 408))) {
        idemKeyRef.current = generateIdempotencyKey();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={ui.page}>
      <header className={ui.topbar}>
        <div className={ui.brandGroup}>
          <Link to="/" className={ui.secondaryBtn}>
            ← Cancelar
          </Link>
          <span className={ui.brand}>Nuevo borrador</span>
        </div>
      </header>

      <div className={styles.formContainer}>
        {loadError && (
          <div className={ui.errorBanner}>
            <span>{loadError}</span>
            <Link to="/templates" className={ui.secondaryBtn}>
              Ir a Plantillas
            </Link>
          </div>
        )}

        {loadingTemplates ? (
          <div className={ui.skeleton} />
        ) : templates.length === 0 ? (
          <div className={ui.emptyState}>
            <h3 className={ui.emptyTitle}>No hay plantillas disponibles</h3>
            <p className={ui.emptyText}>
              Necesitas al menos una plantilla registrada en la API para crear un borrador.
            </p>
            <Link to="/templates" className={ui.primaryBtn}>
              Explorar plantillas
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {submitError && <div className={ui.errorBanner}>{submitError}</div>}

            <section className={`${ui.card} ${styles.sectionCard}`}>
              <h2 className={styles.sectionTitle}>1. Plantilla base</h2>
              <div className={ui.fieldGroup}>
                <label className={ui.label}>Plantilla</label>
                <select
                  className={ui.select}
                  value={templateId}
                  onChange={(e) => {
                    setTemplateId(e.target.value);
                    setMetadataValues({});
                  }}
                >
                  {templates.map((t) => (
                    <option key={t.template_id} value={t.template_id}>
                      {t.name} ({t.target_type})
                    </option>
                  ))}
                </select>
                {selectedTemplate && (
                  <span className={ui.helpText}>
                    Tipo asignado: <strong>{selectedTemplate.target_type}</strong> ·{" "}
                    {selectedTemplate.allow_published_edit
                      ? "Editable tras publicar"
                      : "Bloqueada tras publicar"}
                  </span>
                )}
              </div>
            </section>

            <section className={`${ui.card} ${styles.sectionCard}`}>
              <h2 className={styles.sectionTitle}>2. Identidad del documento</h2>
              <div className={ui.fieldGroup}>
                <label className={ui.label}>Título</label>
                <input
                  type="text"
                  className={`${ui.input} ${fieldErrors.title ? ui.inputError : ""}`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Arquitectura de mi proyecto web"
                />
                {fieldErrors.title ? (
                  <span className={ui.errorText}>{fieldErrors.title}</span>
                ) : (
                  <span className={ui.helpText}>Mínimo 5 caracteres (límite máximo pendiente de confirmar).</span>
                )}
              </div>

              <div className={ui.fieldGroup} style={{ marginBottom: 0 }}>
                <label className={ui.label}>Slug</label>
                <input
                  type="text"
                  className={`${ui.input} ${fieldErrors.slug ? ui.inputError : ""}`}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="Ej. arquitectura-proyecto-web"
                />
                {fieldErrors.slug ? (
                  <span className={ui.errorText}>{fieldErrors.slug}</span>
                ) : (
                  <span className={ui.helpText}>
                    Minúsculas y guiones (la expresión regular completa en el PDF está truncada).
                  </span>
                )}
              </div>
            </section>

            <section className={`${ui.card} ${styles.sectionCard}`}>
              <h2 className={styles.sectionTitle}>3. Contenido inicial (`canvas_blocks`)</h2>
              <CanvasBlocksEditor blocks={canvasBlocks} onChange={setCanvasBlocks} />
            </section>

            {selectedTemplate && (
              <section className={`${ui.card} ${styles.sectionCard}`}>
                <h2 className={styles.sectionTitle}>4. Metadatos iniciales (opcional en borrador)</h2>
                <MetadataFields
                  contract={selectedTemplate.metadata_contract}
                  values={metadataValues}
                  onChange={setMetadataValues}
                />
              </section>
            )}

            <div className={styles.footerActions}>
              <Link to="/" className={ui.secondaryBtn}>
                Cancelar
              </Link>
              <button type="submit" className={ui.primaryBtn} disabled={submitting}>
                {submitting ? "Creando borrador..." : "Crear borrador"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
