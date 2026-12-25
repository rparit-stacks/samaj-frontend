import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FieldError, FieldHelp, digitsOnly } from "./form-parts";

interface BaseProps {
  /** Field key; the element id is "mx-" + name so validation can focus it. */
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  help?: string;
  optional?: boolean;
  placeholder?: string;
}

export function TextField({
  name,
  label,
  value,
  onChange,
  error,
  help,
  optional,
  placeholder,
  numeric,
  type,
  max,
  autoComplete,
  maxLength,
}: BaseProps & { numeric?: boolean; type?: string; max?: string; autoComplete?: string; maxLength?: number }) {
  const id = `mx-${name}`;
  const describedBy = error ? `${id}-err` : help ? `${id}-help` : undefined;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional ? " (optional)" : ""}
      </Label>
      <Input
        id={id}
        type={type ?? "text"}
        inputMode={numeric ? "numeric" : undefined}
        autoComplete={autoComplete ?? "off"}
        placeholder={placeholder}
        value={value}
        max={max}
        maxLength={maxLength ?? (numeric ? 3 : undefined)}
        onChange={(e) => onChange(numeric ? digitsOnly(e.target.value) : e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy}
      />
      {error ? <FieldError id={`${id}-err`} message={error} /> : help ? <FieldHelp id={`${id}-help`}>{help}</FieldHelp> : null}
    </div>
  );
}

export function AreaField({
  name,
  label,
  value,
  onChange,
  error,
  help,
  optional,
  placeholder,
  rows = 4,
  footer,
}: BaseProps & { rows?: number; footer?: ReactNode }) {
  const id = `mx-${name}`;
  const describedBy = error ? `${id}-err` : help ? `${id}-help` : undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional ? " (optional)" : ""}
      </Label>
      <Textarea
        id={id}
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy}
      />
      {error ? <FieldError id={`${id}-err`} message={error} /> : help ? <FieldHelp id={`${id}-help`}>{help}</FieldHelp> : null}
      {footer}
    </div>
  );
}
