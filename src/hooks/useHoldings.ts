import { useCallback, useState } from "react";
import { Holding, currentId } from "@/lib/stocks";
import { readList, saveList } from "@/lib/storage";

const KEY = "my-stocks";

const read = () => {
  const saved = readList<Holding>(KEY, (h) => typeof h.id === "string" && h.quantity >= 0 && h.buyPrice >= 0)
    .map((h) => ({ ...h, id: currentId(h.id) }));
  return saved.filter((h, i) => saved.findIndex((other) => other.id === h.id) === i);
};

/** The user's own stocks. Saved only in this browser: how many shares they have is never sent anywhere. */
export function useHoldings() {
  const [holdings, setHoldings] = useState<Holding[]>(read);

  const change = useCallback((update: (list: Holding[]) => Holding[]) => {
    setHoldings((prev) => {
      const next = update(prev);
      saveList(KEY, next);
      return next;
    });
  }, []);

  /** position: where to put it back after Undo. */
  const saveHolding = useCallback((holding: Holding, position?: number) => change((list) =>
    list.some((h) => h.id === holding.id)
      ? list.map((h) => (h.id === holding.id ? holding : h))
      : [...list.slice(0, position ?? list.length), holding, ...list.slice(position ?? list.length)]), [change]);
  const removeHolding = useCallback((id: string) => change((list) => list.filter((h) => h.id !== id)), [change]);

  return { holdings, saveHolding, removeHolding };
}
