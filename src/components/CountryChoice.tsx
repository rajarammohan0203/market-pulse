import { Flag } from "@/components/Flag";
import { REGIONS, Region, RegionId } from "@/lib/region";

/** Changes the first cards, the money of the totals, and the times. */
export const CountryChoice = ({ region, onChange }: { region: Region; onChange: (id: RegionId) => void }) => (
  <label className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
    <span className="hidden sm:inline">I live in</span>
    <Flag code={region.id} className="h-3.5" />
    <select aria-label="I live in" value={region.id} onChange={(e) => onChange(e.target.value as RegionId)} className="h-11 rounded-md border border-border bg-muted px-2 text-sm text-foreground">
      {REGIONS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>
);
