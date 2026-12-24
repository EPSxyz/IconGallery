import { Search } from "lucide-react";

export default function SearchBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative max-w-md mx-auto">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6252]" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-white border border-[#d4c9b0] rounded-sm pl-10 pr-4 py-2.5 text-base sm:text-sm text-[#2c2c2c] font-sans placeholder-[#7a7060] focus:border-[#2c2c2c] transition-colors"
      />
    </div>
  );
}
