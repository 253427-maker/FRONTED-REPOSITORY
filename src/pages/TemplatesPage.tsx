import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, fetchTemplates } from "../api/client";
import type { TemplateItem } from "../types/cms";
import ui from "../styles/ui.module.css";
import styles from "./TemplatesPage.module.css";

export function TemplatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeType = searchParams.get("target_type") ?? "";

  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [nameFilter, setNameFilter] = useState("");

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchTemplates({
        target_type: activeType || undefined,
        limit: 20,
      });
      setTemplates(res.items);
      setNextCursor(res.next_cursor ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "No se pudieron cargar las plantillas.");
    } finally {
      setLoading(false);
    }
  }, [activeType]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleLoadMore = async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    setError("");
    try {
      const res = await fetchTemplates({
        target_type: activeType || undefined,
        cursor: nextCursor,
        limit: 20,
      });
      setTemplates((prev) => [...prev, ...res.items]);
      setNextCursor(res.next_cursor ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Error al cargar más plantillas.");
    } finally {
      setLoadingMore(false);
    }
  };

  const availableTypes = useMemo(() => {
    const set = new Set<string>(["DEV_BLOG", "LANDING_CV"]);
    templates.forEach((t) => set.add(t.target_type));
    return Array.from(set);
  }, [templates]);

  const visibleTemplates = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    return q ? templates.filter((t) => t.name.toLowerCase().includes(q)) : templates;
  }, [templates, nameFilter]);

  const selectType = (targetType: string) => {
    if (targetType) {
      setSearchParams({ target_type: targetType });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className={ui.page}>
      <header className={ui.topbar}>
        <div className={ui.brandGroup}>
          <Link to="/" className={ui.secondaryBtn}>
            ← Inicio
          </Link>
          <span className={ui.brand}>Plantillas disponibles</span>
        </div>
      </header>

      <div className={styles.filtersBar}>
        <div className={styles.chips}>
          <button
            type="button"
            className={`${styles.chip} ${activeType === "" ? styles.chipActive : ""}`}
            onClick={() => selectType("")}
          >
            Todas
          </button>
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              className={`${styles.chip} ${activeType === type ? styles.chipActive : ""}`}
              onClick={() => selectType(type)}
            >
              {type}
            </button>
          ))}
        </div>

        <input
          type="search"
          className={ui.input}
          style={{ width: 240 }}
          value={nameFilter}
          onChange={(e) => setNameFilter(e.target.value)}
          placeholder="Filtrar por nombre..."
        />
      </div>

      {error && (
        <div className={ui.errorBanner}>
          <span>{error}</span>
          <button type="button" className={ui.secondaryBtn} onClick={() => void loadInitial()}>
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className={styles.grid}>
          <div className={ui.skeleton} />
          <div className={ui.skeleton} />
          <div className={ui.skeleton} />
        </div>
      ) : visibleTemplates.length === 0 ? (
        <div className={ui.emptyState}>
          <h3 className={ui.emptyTitle}>No hay plantillas para mostrar</h3>
          <p className={ui.emptyText}>
            {activeType || nameFilter
              ? "Prueba limpiando los filtros actuales."
              : "No se encontraron plantillas registradas en la API."}
          </p>
          {(activeType || nameFilter) && (
            <button
              type="button"
              className={ui.secondaryBtn}
              onClick={() => {
                setNameFilter("");
                selectType("");
              }}
            >
              Mostrar todas las plantillas
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {visibleTemplates.map((tpl) => (
              <article key={tpl.template_id} className={`${ui.card} ${styles.tplCard}`}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                    <h3 style={{ margin: 0, fontSize: "1.02rem" }}>{tpl.name}</h3>
                    {tpl.is_default && <span className={ui.badge}>Por defecto</span>}
                  </div>
                  <p className={ui.helpText} style={{ margin: "6px 0" }}>
                    Tipo: <strong>{tpl.target_type}</strong> ·{" "}
                    {tpl.allow_published_edit
                      ? "Editable tras publicar"
                      : "Bloqueada tras publicar"}
                  </p>
                  <div style={{ marginTop: 10 }}>
                    <strong style={{ fontSize: "0.86rem" }}>Contrato de metadatos:</strong>
                    <ul className={styles.contractList}>
                      {tpl.metadata_contract.map((m) => (
                        <li key={m.field_key}>
                          <code>{m.field_key}</code> ({m.expected_type}) —{" "}
                          {m.is_required ? "Obligatorio" : "Opcional"}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <Link
                  to={`/documents/new?template_id=${encodeURIComponent(tpl.template_id)}`}
                  className={ui.primaryBtn}
                >
                  Usar plantilla
                </Link>
              </article>
            ))}
          </div>

          {nextCursor && (
            <div style={{ marginTop: 20, textAlign: "center" }}>
              <button
                type="button"
                className={ui.secondaryBtn}
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
              >
                {loadingMore ? "Cargando..." : "Cargar más plantillas"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
