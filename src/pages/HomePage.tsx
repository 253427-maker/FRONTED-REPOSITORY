import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loadRecentDocuments, removeRecentDocument } from "../storage/recentDocs";
import { STATUS_LABELS, type RecentDocumentEntry } from "../types/cms";
import ui from "../styles/ui.module.css";
import styles from "./HomePage.module.css";

export function HomePage() {
  const navigate = useNavigate();
  const [recentDocs, setRecentDocs] = useState<RecentDocumentEntry[]>(() => loadRecentDocuments());
  const [docIdInput, setDocIdInput] = useState("");
  const [docIdError, setDocIdError] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? recentDocs.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.slug.toLowerCase().includes(q) ||
            d.status.toLowerCase().includes(q)
        )
      : recentDocs;

    return [...filtered].sort((a, b) => {
      const cmp = a.updated_at.localeCompare(b.updated_at);
      return sortOrder === "desc" ? -cmp : cmp;
    });
  }, [recentDocs, search, sortOrder]);

  const handleOpenById = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = docIdInput.trim();
    if (!cleaned) {
      setDocIdError("Ingresa un document_id antes de abrir.");
      return;
    }
    setDocIdError("");
    navigate(`/documents/${encodeURIComponent(cleaned)}`);
  };

  const handleRemoveRecent = (documentId: string) => {
    setRecentDocs(removeRecentDocument(documentId));
  };

  return (
    <div className={ui.page}>
      <header className={ui.topbar}>
        <div className={ui.brandGroup}>
          <span className={ui.brand}>CMS Editorial</span>
        </div>
        <nav className={ui.navActions}>
          <Link to="/templates" className={ui.secondaryBtn}>
            Plantillas
          </Link>
          <Link to="/documents/new" className={ui.primaryBtn}>
            + Nuevo documento
          </Link>
        </nav>
      </header>

      <section className={`${ui.card} ${styles.lookupCard}`}>
        <h2 style={{ marginTop: 0, marginBottom: 8, fontSize: "1.05rem" }}>
          Abrir documento por ID
        </h2>
        <p className={ui.helpText} style={{ marginTop: 0, marginBottom: 12 }}>
          La API no incluye listado global de documentos; pega un <code>document_id</code> para consultarlo directamente.
        </p>
        <form onSubmit={handleOpenById} className={styles.lookupRow}>
          <div style={{ flex: 1, width: "100%" }}>
            <input
              type="text"
              className={`${ui.input} ${docIdError ? ui.inputError : ""}`}
              value={docIdInput}
              onChange={(e) => {
                setDocIdInput(e.target.value);
                if (docIdError) setDocIdError("");
              }}
              placeholder="Ej. 0192a3b5-1122-7334-8445-556677889900"
              aria-label="document_id"
            />
            {docIdError && <span className={ui.errorText}>{docIdError}</span>}
          </div>
          <button type="submit" className={ui.secondaryBtn}>
            Abrir
          </button>
        </form>
      </section>

      <section>
        <div className={styles.listHeader}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Documentos recientes (este navegador)</h2>
          <div className={styles.filterRow}>
            <input
              type="search"
              className={ui.input}
              style={{ width: 230 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título o slug..."
            />
            <button
              type="button"
              className={ui.secondaryBtn}
              onClick={() => setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))}
            >
              Orden: {sortOrder === "desc" ? "Más recientes ↓" : "Más antiguos ↑"}
            </button>
          </div>
        </div>

        {recentDocs.length === 0 ? (
          <div className={ui.emptyState}>
            <h3 className={ui.emptyTitle}>Todavía no has abierto documentos desde este navegador</h3>
            <p className={ui.emptyText}>
              Cada borrador que crees o abras se guardará aquí localmente para que puedas retomarlo rápido.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
              <Link to="/documents/new" className={ui.primaryBtn}>
                Crear primer documento
              </Link>
              <Link to="/templates" className={ui.secondaryBtn}>
                Explorar plantillas
              </Link>
            </div>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className={ui.emptyState}>
            <h3 className={ui.emptyTitle}>Sin coincidencias en tu historial local</h3>
            <p className={ui.emptyText}>Prueba con otro término o limpia el filtro de búsqueda.</p>
            <button type="button" className={ui.secondaryBtn} onClick={() => setSearch("")}>
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <div className={styles.docList}>
            {filteredDocs.map((doc) => (
              <article key={doc.document_id} className={`${ui.card} ${styles.docRow}`}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <strong>{doc.title}</strong>
                    <span className={`${ui.badge} ${ui[`badge${doc.status}`]}`}>
                      {STATUS_LABELS[doc.status] ?? doc.status}
                    </span>
                  </div>
                  <div className={styles.docMeta}>
                    <code>{doc.slug}</code> · Tipo: {doc.content_type} · Actualizado: {doc.updated_at}
                  </div>
                </div>
                <div className={styles.docActions}>
                  <Link to={`/documents/${encodeURIComponent(doc.document_id)}`} className={ui.secondaryBtn}>
                    Abrir
                  </Link>
                  <button
                    type="button"
                    className={ui.dangerBtn}
                    onClick={() => handleRemoveRecent(doc.document_id)}
                  >
                    Quitar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
