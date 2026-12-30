import { useCallback } from "react";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SourceLink } from "@/components/SourceLink";
import { BEFORE_INVESTING, BEFORE_SOURCES, FIRST_STEPS, GUIDES, INSURANCE_TIPS, STAY_SAFE, Source, WORDS } from "@/lib/learn";

type Steps = readonly (readonly [title: string, text: string])[];

const StepCards = ({ steps }: { steps: Steps }) => (
  <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {steps.map(([title, text], i) => (
      <li key={title}>
        <Card className="flex h-full gap-3 border-border bg-card p-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        </Card>
      </li>
    ))}
  </ol>
);

const Tips = ({ title, tips }: { title: string; tips: readonly string[] }) => (
  <Card className="border-border bg-card p-4">
    <h3 className="mb-2 flex items-center gap-2 font-bold text-foreground"><ShieldCheck className="h-5 w-5 text-primary" /> {title}</h3>
    <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">{tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
  </Card>
);

const Sources = ({ sources }: { sources: readonly Source[] }) => (
  <p className="text-xs text-muted-foreground">Read more: {sources.map(([name, url], i) => <span key={url}>{i > 0 && ", "}<SourceLink href={url}>{name}</SourceLink></span>)}. This page explains the basics and is not personal advice.</p>
);

const TABS = [["", "Start here"], ...GUIDES.map((g) => [g.id, g.tab]), ["words", "Market words"]];

export const LearnPanel = ({ part, onOpen }: { part: string; onOpen: (part: string) => void }) => {
  const current = TABS.some(([id]) => id === part) ? part : "";
  const guide = GUIDES.find((g) => g.id === current);
  // "#learn/protect" goes straight to the list at the bottom of the first page.
  const goTo = useCallback((element: HTMLElement | null) => { if (part === "protect" && element) setTimeout(() => element.scrollIntoView?.({ block: "start" }), 50); }, [part]);
  return (
    <div className="max-w-5xl space-y-5">
      <h2 className="text-lg font-bold text-foreground">Learn</h2>
      <div role="group" aria-label="Guides" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:flex-wrap md:px-0">
        {TABS.map(([id, name]) => (
          <button key={id} onClick={() => onOpen(id)} aria-pressed={current === id} className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium transition-colors ${current === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
            {name}
          </button>
        ))}
      </div>

      {current === "" && <><StepCards steps={FIRST_STEPS} /><Tips title="Stay safe" tips={STAY_SAFE} />
        <section ref={goTo} aria-label="Before you invest" className="scroll-mt-32 space-y-3">
          <div>
            <h3 className="text-xl font-bold text-foreground">Before you invest: have these first</h3>
            <p className="mt-1 text-sm text-muted-foreground">Without them, one illness or a lost job can force you to sell your investments at a bad price.</p>
          </div>
          <StepCards steps={BEFORE_INVESTING} />
          <Tips title="When you buy insurance" tips={INSURANCE_TIPS} />
          <Sources sources={BEFORE_SOURCES} />
        </section></>}

      {guide && (
        <>
          <div>
            <h3 className="text-xl font-bold text-foreground">{guide.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{guide.intro}</p>
          </div>
          <StepCards steps={guide.steps} />
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <h3 className="p-4 pb-2 font-bold text-foreground">{guide.choice.title}</h3>
            <dl className="divide-y divide-border">
              {guide.choice.rows.map(([name, text]) => (
                <div key={name} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[14rem_1fr] sm:gap-4"><dt className="font-semibold text-foreground">{name}</dt><dd className="text-muted-foreground">{text}</dd></div>
              ))}
            </dl>
          </div>
          <Tips title="Be careful" tips={guide.risks} />
          {guide.sources && <Sources sources={guide.sources} />}
        </>
      )}

      {current === "words" && (
        <Card className="divide-y divide-border border-border bg-card">
          {WORDS.map(([word, meaning]) => (
            <details key={word} className="group">
              <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted/30">{word}</summary>
              <p className="px-4 pb-4 text-sm text-muted-foreground">{meaning}</p>
            </details>
          ))}
        </Card>
      )}
    </div>
  );
};
