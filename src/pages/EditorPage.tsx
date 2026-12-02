import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ApiError,
  archiveDocument,
  deleteDocument,
  fetchDocument,
  fetchTemplates,
  generateIdempotencyKey,
  publishDocument,
  updateDocument,
} from "../api/client";
import { CanvasBlocksEditor } from "../components/CanvasBlocksEditor";
import { MetadataFields } from "../components/MetadataFields";
import { removeRecentDocument, upsertRecentDocument } from "../storage/recentDocs";
import {
  STATUS_LABELS,
  type CanvasBlock,
  type DocumentDetail,
  type MetadataContractItem,
} from "../types/cms";
import ui from "../styles/ui.module.css";
import styles from "./EditorPage.module.css";

export function EditorPage() {
  const { documentId = "" } = useParams();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [templateContract, setTemplateContract] = useState<MetadataContractItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [asyncNotice, setAsyncNotice] = useState("");

  // Estado editable del formulario
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [blocks, setBlocks] = useState<CanvasBlock[]>([]);
  const [metadataValues, setMetadataValues] = useState<Record<string, unknown>>({});
  const [missingMetadataKeys, setMissingMetadataKeys] = useState<string[]>([]);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"delete" | "archive" | null>(null);

  const loadAll = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError("");
    setNotFound(false);

    try {
      const loaded = await fetchDocument(documentId);
      setDoc(loaded);
      setTitle(loaded.title);
      setSlug(loaded.slug);
      setBlocks(loaded.canvas_blocks);
      setMetadataValues(loaded.metadata_values ?? {});

      upsertRecentDocument({
        document_id: loaded.document_id,
        title: loaded.title,
        slug: loaded.slug,
        content_type: loaded.content_type,
        status: loaded.status,
        updated_at: loaded.updated_at,
      });

      if (loaded.frozen_template?.metadata_contract) {
        setTemplateContract(loaded.frozen_template.metadata_contract);
      } else {
        const tplList = await fetchTemplates({ limit: 50 });
        const tpl = tplList.items.find((t) => t.template_id === loaded.template_id);
        setTemplateContract(tpl?.metadata_contract ?? []);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof ApiError ? err.detail : "No se pudo cargar el documento.");
      }
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isEditable = useMemo(() => {
    if (!doc) return false;
    if (doc.status === "ARCHIVADO") return false;
    if (doc.status === "PUBLICADO") {
      return Boolean(doc.frozen_template?.allow_published_edit);
    }
    return true;
  }, [doc]);

  const handleSave = async (): Promise<boolean> => {
    if (!doc) return false;
    setError("");
    setSuccessMsg("");
    setAsyncNotice("");
    setMissingMetadataKeys([]);
    setBusyAction("save");

    try {
      const res = await updateDocument(doc.document_id, {
        title: title.trim(),
        slug: slug.trim(),
        metadata_values: metadataValues,
        canvas_blocks: blocks,
      });
      await loadAll();
      if (res.status === 202) {
        setAsyncNotice(
          "Procesando recompilación en segundo plano (HTTP 202). La operación aún está en curso; consulta el estado actualizado cuando desees."
        );
      } else if (res.data.recompilation_triggered) {
        setSuccessMsg("Cambios guardados y recompilación disparada.");
      } else {
        setSuccessMsg("Cambios guardados correctamente.");
      }
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "No se pudieron guardar los cambios.");
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    if (!doc) return;
    setError("");
    setSuccessMsg("");
    setAsyncNotice("");

    const missing = templateContract
      .filter((rule) => {
        if (!rule.is_required) return false;
        const val = metadataValues[rule.field_key];
        return val === undefined || val === null || String(val).trim() === "";
      })
      .map((r) => r.field_key);

    if (missing.length > 0) {
      setMissingMetadataKeys(missing);
      setError(`Completa los campos obligatorios antes de publicar: ${missing.join(", ")}.`);
      return;
    }

    // Guardar primero los cambios locales antes de publicar
    const saved = await handleSave();
    if (!saved) return;

    setSuccessMsg("");
    setBusyAction("publish");
    try {
      const pubRes = await publishDocument(doc.document_id, true, generateIdempotencyKey());
      await loadAll();
      if (pubRes.status === 202) {
        setAsyncNotice(
          "Publicación en proceso en segundo plano (HTTP 202). El disparo al pipeline estático sigue en curso; usa 'Actualizar estado' para consultar."
        );
      } else {
        setSuccessMsg("Documento publicado correctamente.");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "No se pudo publicar el documento.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleArchive = async () => {
    if (!doc) return;
    setConfirmAction(null);
    setBusyAction("archive");
    setError("");
    setSuccessMsg("");
    try {
      await archiveDocument(doc.document_id, generateIdempotencyKey());
      await loadAll();
      setSuccessMsg("Documento archivado de forma definitiva.");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "No se pudo archivar el documento.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    setConfirmAction(null);
    setBusyAction("delete");
    setError("");
    try {
      await deleteDocument(doc.document_id);
      removeRecentDocument(doc.document_id);
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "No se pudo eliminar el borrador.");
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className={ui.page}>
        <div className={ui.skeleton} style={{ height: 220 }} />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className={ui.page}>
        <div className={ui.emptyState}>
          <h2 className={ui.emptyTitle}>No encontramos este documento</h2>
          <p className={ui.emptyText}>
            El identificador <code>{documentId}</code> no existe en el servidor o fue eliminado.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className={ui.secondaryBtn}
              onClick={() => {
                removeRecentDocument(documentId);
                navigate("/");
              }}
            >
              Quitar de recientes y volver a Inicio
            </button>
            <Link to="/" className={ui.primaryBtn}>
              Volver a Inicio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className={ui.page}>
        <div className={ui.errorBanner}>
          <span>{error || "Error al cargar el documento."}</span>
          <button type="button" className={ui.secondaryBtn} onClick={() => void loadAll()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={ui.page}>
      <header className={ui.topbar}>
        <div className={ui.brandGroup}>
          <Link to="/" className={ui.secondaryBtn}>
            ← Inicio
          </Link>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className={ui.brand}>{doc.title}</span>
              <span className={`${ui.badge} ${ui[`badge${doc.status}`]}`}>
                {STATUS_LABELS[doc.status] ?? doc.status}
              </span>
            </div>
            <span className={ui.helpText}>
              ID: <code>{doc.document_id}</code> · Actualizado: {doc.updated_at}
            </span>
          </div>
        </div>

        <div className={ui.navActions}>
          {isEditable && (
            <button
              type="button"
              className={doc.status === "PUBLICADO" ? ui.primaryBtn : ui.secondaryBtn}
              onClick={() => void handleSave()}
              disabled={busyAction !== null}
            >
              {busyAction === "save"
                ? "Guardando..."
                : doc.status === "PUBLICADO"
                  ? "Guardar y republicar"
                  : "Guardar cambios"}
            </button>
          )}

          {(doc.status === "BORRADOR" || doc.status === "EN_REVISION") && (
            <>
              <button
                type="button"
                className={ui.primaryBtn}
                onClick={() => void handlePublish()}
                disabled={busyAction !== null}
              >
                {busyAction === "publish" ? "Publicando..." : "Publicar documento"}
              </button>
              <button
                type="button"
                className={ui.dangerBtn}
                onClick={() => setConfirmAction("delete")}
                disabled={busyAction !== null}
              >
                Eliminar borrador
              </button>
            </>
          )}

          {doc.status === "PUBLICADO" && (
            <button
              type="button"
              className={ui.dangerBtn}
              onClick={() => setConfirmAction("archive")}
              disabled={busyAction !== null}
            >
              Archivar
            </button>
          )}
        </div>
      </header>

      {confirmAction === "delete" && (
        <div className={styles.confirmBox}>
          <span>¿Eliminar físicamente este borrador? Esta acción no se puede deshacer.</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={ui.secondaryBtn} onClick={() => setConfirmAction(null)}>
              Cancelar
            </button>
            <button type="button" className={ui.dangerBtn} onClick={() => void handleDelete()}>
              Sí, eliminar borrador
            </button>
          </div>
        </div>
      )}

      {confirmAction === "archive" && (
        <div className={styles.confirmBox}>
          <span>¿Archivar publicación? El estado ARCHIVADO es definitivo y de solo lectura.</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={ui.secondaryBtn} onClick={() => setConfirmAction(null)}>
              Cancelar
            </button>
            <button type="button" className={ui.dangerBtn} onClick={() => void handleArchive()}>
              Sí, archivar
            </button>
          </div>
        </div>
      )}

      {doc.status === "ARCHIVADO" && (
        <div className={ui.infoBanner}>
          Este documento está archivado. Es un estado terminal de solo lectura.
        </div>
      )}

      {doc.status === "PUBLICADO" && !doc.frozen_template?.allow_published_edit && (
        <div className={ui.infoBanner}>
          La plantilla congelada no permite editar este documento después de publicarlo.
        </div>
      )}

      {asyncNotice && (
        <div className={ui.infoBanner}>
          {asyncNotice}{" "}
          <button type="button" className={ui.secondaryBtn} onClick={() => void loadAll()}>
            Actualizar estado
          </button>
        </div>
      )}

      {successMsg && <div className={ui.successBanner}>{successMsg}</div>}

      {error && (
        <div className={ui.errorBanner}>
          <span>{error}</span>
          <button type="button" className={ui.secondaryBtn} onClick={() => void loadAll()}>
            Recargar documento
          </button>
        </div>
      )}

      <div className={styles.editorLayout}>
        <main className={styles.canvasCol}>
          <div className={ui.card} style={{ marginBottom: 16 }}>
            <div className={ui.fieldGroup}>
              <label className={ui.label}>Título</label>
              <input
                type="text"
                className={ui.input}
                value={title}
                disabled={!isEditable}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className={ui.fieldGroup} style={{ marginBottom: 0 }}>
              <label className={ui.label}>Slug</label>
              <input
                type="text"
                className={ui.input}
                value={slug}
                disabled={!isEditable}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>

          <h2 style={{ fontSize: "1rem", margin: "0 0 10px" }}>Lienzo por bloques (`canvas_blocks`)</h2>
          <CanvasBlocksEditor blocks={blocks} disabled={!isEditable} onChange={setBlocks} />
        </main>

        <aside className={styles.sidebarCol}>
          <section className={ui.card}>
            <h2 style={{ fontSize: "1rem", marginTop: 0 }}>Metadatos (`metadata_contract`)</h2>
            <MetadataFields
              contract={templateContract}
              values={metadataValues}
              disabled={!isEditable}
              missingKeys={missingMetadataKeys}
              onChange={(next) => {
                setMetadataValues(next);
                setMissingMetadataKeys([]);
              }}
            />
          </section>

          <section className={ui.card}>
            <h2 style={{ fontSize: "1rem", marginTop: 0 }}>Última revisión (`latest_review`)</h2>
            {doc.latest_review ? (
              <div className={ui.helpText}>
                <div>Report ID: {doc.latest_review.report_id}</div>
                <div>Auditado: {doc.latest_review.audited_at}</div>
                <div>Observaciones: {doc.latest_review.findings.length}</div>
              </div>
            ) : (
              <p className={ui.helpText} style={{ margin: 0 }}>
                Sin auditoría registrada (el envío a revisión queda fuera de este MVP inicial).
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
