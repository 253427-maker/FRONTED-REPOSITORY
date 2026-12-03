import { useState } from "react";
import { clearAdminKey, getAdminKey, setAdminKey } from "../storage/adminKey";
import ui from "../styles/ui.module.css";

export function ApiKeyBar() {
  const [savedKey, setSavedKey] = useState<string>(() => getAdminKey());
  const [draft, setDraft] = useState<string>("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setAdminKey(draft);
    setSavedKey(draft.trim());
    setDraft("");
  };

  const handleClear = () => {
    clearAdminKey();
    setSavedKey("");
    setDraft("");
  };

  return (
    <div
      style={{
        background: "#ffffff",
        borderBottom: "1px solid var(--border)",
        padding: "8px 16px",
        fontSize: "0.86rem",
      }}
    >
      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div>
          <strong>Clave de escritura (X-API-Key):</strong>{" "}
          {savedKey ? (
            <span style={{ color: "var(--success)", fontWeight: 600 }}>
              Configurada en esta sesión (sessionStorage)
            </span>
          ) : (
            <span style={{ color: "var(--muted)" }}>
              No ingresada (requerida para crear, editar, publicar o eliminar si la API tiene token)
            </span>
          )}
        </div>

        <form
          onSubmit={handleSave}
          style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
        >
          <input
            type="password"
            className={ui.input}
            style={{ width: 210, padding: "5px 9px" }}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={savedKey ? "Cambiar clave..." : "Pegar clave de acceso..."}
            aria-label="Clave X-API-Key"
          />
          <button type="submit" className={ui.secondaryBtn} style={{ padding: "5px 10px" }}>
            Guardar en sesión
          </button>
          {savedKey && (
            <button
              type="button"
              className={ui.dangerBtn}
              style={{ padding: "5px 10px" }}
              onClick={handleClear}
            >
              Limpiar
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
