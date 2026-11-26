type Step = { label: string; done: boolean; current?: boolean };
export default function LearningSteps({ steps, label }: { steps: Step[]; label: string }) {
  return <ol className="learning-steps" aria-label={label}>{steps.map((step, index) => <li key={`${index}-${step.label}`} className={step.done ? "is-done" : step.current ? "is-current" : ""} aria-current={step.current ? "step" : undefined}><span className="step-dot" aria-hidden="true">{step.done ? "✓" : index + 1}</span><span>{step.label}</span><span className="sr-only">{step.done ? "已练" : step.current ? "当前" : "待练"}</span></li>)}</ol>;
}
