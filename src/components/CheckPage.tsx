import { ArrowLeft, Check, ChevronRight, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShareButtons } from "@/components/ShareButtons";
import { Answers, QUESTIONS, SavedCheck, isDone, levelOf, nextSteps, questionsFor, readCheck, saveCheck, scoreOf } from "@/lib/check";
import { Section } from "@/lib/nav";

const AROUND = 2 * Math.PI * 42;
const colorOf = (score: number) => (score >= 60 ? "text-positive" : score >= 40 ? "text-accent" : "text-negative");

const ScoreRing = ({ score }: { score: number }) => (
  <div className="relative mx-auto h-40 w-40 shrink-0">
    <svg viewBox="0 0 100 100" className={`h-full w-full -rotate-90 ${colorOf(score)}`} aria-hidden>
      <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" className="stroke-muted" />
      {score > 0 && <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(score / 100) * AROUND} ${AROUND}`} />}
    </svg>
    <p className="absolute inset-0 flex flex-col items-center justify-center font-mono"><span className="text-4xl font-bold text-foreground">{score}</span><span className="text-xs text-muted-foreground">out of 100</span></p>
  </div>
);

/** One question at a time. Then a score and the next three things to do. */
export const CheckPage = ({ onOpen }: { onOpen: (section: Section, part?: string) => void }) => {
  const [saved, setSaved] = useState<SavedCheck | null>(readCheck);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const isFirst = useRef(true);

  // Screen readers and keyboard users follow to the next question. Not on the first view.
  useEffect(() => {
    if (isFirst.current) isFirst.current = false;
    else heading.current?.focus();
  }, [step, saved]);

  const questions = questionsFor(answers);
  const choose = (answer: number | number[]) => {
    const next = { ...answers, [questions[step].id]: answer };
    setAnswers(next);
    if (step + 1 < questionsFor(next).length || !isDone(next)) return setStep(step + 1);
    const check = { answers: next, at: Date.now(), previous: previous.current };
    saveCheck(check);
    setSaved(check);
    window.scrollTo(0, 0);
  };
  const previous = useRef<number | null>(null);
  const restart = () => {
    previous.current = saved ? scoreOf(saved.answers) : null;
    setAnswers({});
    setStep(0);
    setSaved(null); // the old result stays saved until the new one is ready
  };
  const forget = () => {
    saveCheck(null);
    previous.current = null;
    setAnswers({});
    setStep(0);
    setSaved(null);
  };

  if (saved) {
    const score = scoreOf(saved.answers);
    const level = levelOf(score);
    const steps = nextSteps(saved.answers);
    const change = saved.previous === null ? 0 : score - saved.previous;
    return (
      <div className="max-w-3xl space-y-5">
        <h2 ref={heading} tabIndex={-1} className="text-lg font-bold text-foreground outline-none">Your money health</h2>
        <Card role="region" aria-label="Your score" className="flex flex-col items-center gap-5 border-border bg-card p-5 sm:flex-row">
          <ScoreRing score={score} />
          <div className="space-y-2 text-center sm:text-left">
            <p className={`text-xl font-bold ${colorOf(score)}`}>{level.name}</p>
            <p className="text-sm text-foreground">{level.text}</p>
            {saved.previous !== null && <p className="text-sm text-muted-foreground">Last time: {saved.previous}. {change > 0 ? `You gained ${change} points!` : change < 0 ? `That is ${-change} points less.` : "The same as now."}</p>}
          </div>
        </Card>

        <section aria-label="What to do next" className="space-y-3">
          <h3 className="font-bold text-foreground">{steps.length ? `Your next ${steps.length === 1 ? "step" : `${steps.length} steps`}` : "Nothing is missing"}</h3>
          {!steps.length && <p className="text-sm text-muted-foreground">You gave the best answer everywhere. Check again when something changes: a new job, a marriage, a child or a new loan.</p>}
          <ol className="space-y-3">
            {steps.map((todo, i) => (
              <li key={todo.id}>
                <Card className="flex gap-3 border-border bg-card p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i + 1}</span>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-foreground">{todo.title}</h4>
                    <p className="mt-1 text-sm text-muted-foreground">{todo.text}</p>
                    <button onClick={() => onOpen(todo.link.section, todo.link.part)} className="flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline">{todo.link.label}<ChevronRight className="h-4 w-4" /></button>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <Card className="space-y-3 border-primary/40 bg-card p-4">
          <div>
            <h3 className="font-bold text-foreground">What is the score of your friends?</h3>
            <p className="text-sm text-muted-foreground">Only your score is in the message. Your answers are not.</p>
          </div>
          <ShareButtons page="check" text={`My money health score is ${score}/100. What is yours? 2 minutes, no login:`} />
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-11" onClick={restart}><RotateCcw className="mr-2 h-4 w-4" />Check again</Button>
          <Button variant="ghost" className="h-11 text-muted-foreground" onClick={forget}>Delete my answers</Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Checked on {new Date(saved.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Your answers are saved only in this browser and are never sent to us.
          The score is our own simple measure, based on common money rules. It is for learning and is not personal advice.
        </p>
      </div>
    );
  }

  const question = questions[step];
  const answer = answers[question.id];
  const ticked = Array.isArray(answer) ? answer : [];
  const none = question.options.length - 1;
  const tick = (i: number) => {
    if (i === none) return choose([none]);
    const real = ticked.filter((n) => n !== none);
    setAnswers({ ...answers, [question.id]: real.includes(i) ? real.filter((n) => n !== i) : [...real, i] });
  };
  const isChosen = (i: number) => (question.isMulti ? ticked.includes(i) : answer === i);
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Money Health Check</h2>
        <p className="text-sm text-muted-foreground">{QUESTIONS.length} questions, about 2 minutes. No login, no names, no amounts. Your answers stay in this browser.</p>
      </div>
      <Card className="space-y-4 border-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={step} className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-[width]" style={{ width: `${(step / questions.length) * 100}%` }} /></div>
          <p className="shrink-0 text-xs text-muted-foreground">Question {step + 1} of {questions.length}</p>
        </div>
        <div>
          <h3 ref={heading} tabIndex={-1} className="text-xl font-bold leading-snug text-foreground outline-none">{question.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{question.help}</p>
        </div>
        <div role="group" aria-label={question.title} className="space-y-2">
          {question.options.map((option, i) => (
            <button key={option.text} onClick={() => (question.isMulti ? tick(i) : choose(i))} aria-pressed={isChosen(i)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${isChosen(i) ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/40 text-foreground hover:border-primary/50"}`}>
              {question.isMulti && i !== none && <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${isChosen(i) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"}`}>{isChosen(i) && <Check className="h-4 w-4" />}</span>}
              {option.text}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          {step > 0 && <Button variant="ghost" className="h-11 px-2 text-muted-foreground" onClick={() => setStep(step - 1)}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>}
          {question.isMulti && <Button className="ml-auto h-11 px-6" disabled={!ticked.some((i) => i !== none)} onClick={() => choose(ticked)}>Next</Button>}
        </div>
      </Card>
    </div>
  );
};
