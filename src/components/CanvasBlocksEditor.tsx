import { useState } from "react";
import type { CanvasBlock } from "../types/cms";
import ui from "../styles/ui.module.css";

interface CanvasBlocksEditorProps {
  blocks: CanvasBlock[];
  disabled?: boolean;
  onChange: (nextBlocks: CanvasBlock[]) => void;
}

function getBlockMainText(payload: Record<string, unknown>): string {
  if (typeof payload.text === "string") return payload.text;
  if (typeof payload.code === "string") return payload.code;
  const firstString = Object.values(payload).find((v) => typeof v === "string");
  return typeof firstString === "string" ? firstString : "";
}

export function CanvasBlocksEditor({ blocks, disabled = false, onChange }: CanvasBlocksEditorProps) {
  const [rawOpenIndex, setRawOpenIndex] = useState<number | null>(null);
  const [rawDraft, setRawDraft] = useState<string>("");
  const [rawError, setRawError] = useState<string>("");

  const reindex = (list: CanvasBlock[]): CanvasBlock[] =>
    list.map((b, idx) => ({ ...b, order_index: idx + 1 }));

  const updateBlock = (index: number, patch: Partial<CanvasBlock>) => {
    const next = blocks.map((b, i) => (i === index ? { ...b, ...patch } : b));
    onChange(reindex(next));
  };

  const addBlock = () => {
    onChange(
      reindex([
        ...blocks,
        {
          block_type: "HEADING",
          order_index: blocks.length + 1,
          content_payload: { text: "" },
        },
      ])
    );
  };

  const removeBlock = (index: number) => {
    if (blocks.length <= 1) return;
    onChange(reindex(blocks.filter((_, i) => i !== index)));
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(reindex(copy));
  };

  const openRawEditor = (index: number) => {
    setRawOpenIndex(index);
    setRawDraft(JSON.stringify(blocks[index].content_payload, null, 2));
    setRawError("");
  };

  const applyRawEditor = (index: number) => {
    try {
      const parsed: unknown = JSON.parse(rawDraft);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setRawError("El contenido debe ser un objeto JSON.");
        return;
      }
      updateBlock(index, { content_payload: parsed as Record<string, unknown> });
      setRawOpenIndex(null);
      setRawError("");
    } catch {
      setRawError("JSON inválido. Revisa comillas y llaves.");
    }
  };

  return (
    <div>
      {blocks.map((block, index) => (
        <div
          key={block.block_id ?? `new-${index}`}
          className={ui.card}
          style={{ marginBottom: 12 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 10,
            }}
          >
            <strong>Bloque #{block.order_index}</strong>
            {!disabled && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={ui.secondaryBtn}
                  onClick={() => moveBlock(index, -1)}
                  disabled={index === 0}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={ui.secondaryBtn}
                  onClick={() => moveBlock(index, 1)}
                  disabled={index === blocks.length - 1}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={ui.secondaryBtn}
                  onClick={() =>
                    rawOpenIndex === index ? setRawOpenIndex(null) : openRawEditor(index)
                  }
                >
                  {rawOpenIndex === index ? "Vista simple" : "JSON del bloque"}
                </button>
                <button
                  type="button"
                  className={ui.dangerBtn}
                  onClick={() => removeBlock(index)}
                  disabled={blocks.length <= 1}
                >
                  Quitar
                </button>
              </div>
            )}
          </div>

          <div className={ui.fieldGroup}>
            <label className={ui.label}>Tipo de bloque (`block_type`)</label>
            <input
              list="cms-block-types"
              className={ui.input}
              value={block.block_type}
              disabled={disabled}
              onChange={(e) => updateBlock(index, { block_type: e.target.value })}
              placeholder="Ej. HEADING o CODE (enum completo pendiente)"
            />
            <span className={ui.helpText}>
              Valores visibles en la especificación: HEADING, CODE (lista completa pendiente de confirmar).
            </span>
          </div>

          {rawOpenIndex === index ? (
            <div className={ui.fieldGroup}>
              <label className={ui.label}>`content_payload` (JSON)</label>
              <textarea
                className={ui.textarea}
                rows={4}
                value={rawDraft}
                disabled={disabled}
                onChange={(e) => setRawDraft(e.target.value)}
              />
              {rawError && <span className={ui.errorText}>{rawError}</span>}
              {!disabled && (
                <div>
                  <button
                    type="button"
                    className={ui.secondaryBtn}
                    onClick={() => applyRawEditor(index)}
                  >
                    Aplicar JSON
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={ui.fieldGroup} style={{ marginBottom: 0 }}>
              <label className={ui.label}>Contenido principal</label>
              <textarea
                className={ui.textarea}
                rows={3}
                value={getBlockMainText(block.content_payload)}
                disabled={disabled}
                onChange={(e) =>
                  updateBlock(index, {
                    content_payload: { ...block.content_payload, text: e.target.value },
                  })
                }
                placeholder="Escribe el contenido del bloque..."
              />
            </div>
          )}
        </div>
      ))}

      <datalist id="cms-block-types">
        <option value="HEADING" />
        <option value="CODE" />
      </datalist>

      {!disabled && (
        <button type="button" className={ui.secondaryBtn} onClick={addBlock}>
          + Agregar bloque
        </button>
      )}
    </div>
  );
}
