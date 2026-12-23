import { useId } from "react";

// 16px text on phones stops iOS zooming the page when a field gets focus.
export const inputClass = (error?: string) =>
  `w-full bg-white border rounded-sm px-3 py-2.5 text-base sm:text-sm text-[#2c2c2c] font-sans transition-colors ${
    error ? "border-[#c0392b]" : "border-[#d4c9b0] focus:border-[#2c2c2c]"
  }`;

// A labelled field that ties its hint and error message to the control for screen readers.
export function FormField({
  label,
  required = false,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    required: boolean;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-1.5">
        {label}
        {required && <span className="text-[#c0392b] ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children({ id, required, className: inputClass(error), "aria-invalid": !!error, "aria-describedby": described })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-[#6b6252] font-sans">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-[#c0392b] font-sans">{error}</p>}
    </div>
  );
}

// Hidden from people; bots that fill every field give themselves away.
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="hidden" aria-hidden="true">
      <input type="text" name="company" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
