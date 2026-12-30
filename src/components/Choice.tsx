interface ChoiceProps<T extends string> {
  label: string;
  options: [id: T, name: string][];
  selected: T;
  onSelect: (id: T) => void;
}

/** A row of buttons where one is always chosen. */
export const Choice = <T extends string>({ label, options, selected, onSelect }: ChoiceProps<T>) => (
  <div role="group" aria-label={label} className={`grid w-full gap-1 rounded-lg bg-muted p-1 sm:flex sm:w-fit ${options.length === 4 ? "grid-cols-2" : "auto-cols-fr grid-flow-col"}`}>
    {options.map(([id, name]) => (
      <button
        key={id}
        type="button"
        onClick={() => onSelect(id)}
        aria-pressed={selected === id}
        className={`min-h-10 flex-1 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors sm:px-5 ${selected === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
      >
        {name}
      </button>
    ))}
  </div>
);
