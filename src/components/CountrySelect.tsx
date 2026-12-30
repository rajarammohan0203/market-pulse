import { useId } from "react";
import { nameOf } from "@/lib/worldmap";

export const CountrySelect = ({ label, value, codes, onChange }: { label: string; value: string; codes: string[]; onChange: (code: string) => void }) => {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-md border border-border bg-muted px-2 text-base text-foreground sm:text-sm">
        {codes.map((code) => <option key={code} value={code}>{nameOf(code)}</option>)}
      </select>
    </div>
  );
};
