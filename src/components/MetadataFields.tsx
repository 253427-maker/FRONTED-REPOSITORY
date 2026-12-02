import type { MetadataContractItem } from "../types/cms";
import ui from "../styles/ui.module.css";

interface MetadataFieldsProps {
  contract: MetadataContractItem[];
  values: Record<string, unknown>;
  disabled?: boolean;
  missingKeys?: string[];
  onChange: (nextValues: Record<string, unknown>) => void;
}

export function MetadataFields({
  contract,
  values,
  disabled = false,
  missingKeys = [],
  onChange,
}: MetadataFieldsProps) {
  if (contract.length === 0) {
    return <p className={ui.helpText}>Esta plantilla no define campos de metadatos.</p>;
  }

  const handleFieldChange = (item: MetadataContractItem, raw: string) => {
    const next = { ...values };
    if (raw.trim() === "") {
      delete next[item.field_key];
    } else if (item.expected_type.toUpperCase() === "INT") {
      const parsed = Number(raw);
      next[item.field_key] = Number.isNaN(parsed) ? raw : Math.trunc(parsed);
    } else {
      next[item.field_key] = raw;
    }
    onChange(next);
  };

  return (
    <div>
      {contract.map((item) => {
        const currentVal = values[item.field_key];
        const stringVal = currentVal === undefined || currentVal === null ? "" : String(currentVal);
        const isMissing = missingKeys.includes(item.field_key);

        return (
          <div key={item.field_key} className={ui.fieldGroup}>
            <label className={ui.label}>
              {item.field_key} {item.is_required ? "(Obligatorio para publicar)" : "(Opcional)"}
            </label>
            <input
              type={item.expected_type.toUpperCase() === "INT" ? "number" : "text"}
              className={`${ui.input} ${isMissing ? ui.inputError : ""}`}
              value={stringVal}
              disabled={disabled}
              onChange={(e) => handleFieldChange(item, e.target.value)}
              placeholder={`Tipo esperado: ${item.expected_type}`}
            />
            {isMissing && (
              <span className={ui.errorText}>Completa este campo obligatorio antes de publicar.</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
