"use client";

import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  type ReactNode,
  useEffect,
  useState,
} from "react";
import {
  buildSchedule,
  createDefaultPlan,
  formatClock,
  formatCountdown,
  formatDate,
  formatMinutes,
  isValidPlan,
  type RunwayPlan,
  type RunwayStep,
  type ScheduleItem,
  type StepIcon,
  totalRunwayMinutes,
} from "@/lib/runway";

type Screen = "plan" | "live" | "review";
type Pace = "early" | "right" | "late";

const STORAGE_KEY = "runway-plan-v1";
const spring = { type: "spring" as const, stiffness: 260, damping: 28 };

export default function RunwayApp() {
  const [mounted, setMounted] = useState(false);
  const [plan, setPlan] = useState<RunwayPlan | null>(null);
  const [screen, setScreen] = useState<Screen>("plan");
  const [completed, setCompleted] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const fresh = createDefaultPlan();
    let next = fresh;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const saved = raw ? (JSON.parse(raw) as RunwayPlan) : null;
      if (saved && isValidPlan(saved)) {
        next = {
          ...saved,
          arrival:
            new Date(saved.arrival).getTime() > Date.now() + 10 * 60_000
              ? saved.arrival
              : fresh.arrival,
        };
      }
    } catch {
      next = fresh;
    }
    queueMicrotask(() => {
      if (cancelled) return;
      setPlan(next);
      setMounted(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mounted || !plan) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  }, [mounted, plan]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  if (!mounted || !plan) return <LaunchScreen />;

  const schedule = buildSchedule(plan);

  function beginRunway() {
    setCompleted([]);
    setScreen("live");
  }

  function completeItem(id: string) {
    if (completed.includes(id)) return;
    const next = [...completed, id];
    setCompleted(next);
    if (next.length === schedule.length) setScreen("review");
  }

  function finishReview(longIds: string[]) {
    if (longIds.length) {
      setPlan((current) =>
        current
          ? {
              ...current,
              steps: current.steps.map((step) =>
                longIds.includes(step.id)
                  ? { ...step, minutes: step.minutes + 2 }
                  : step,
              ),
            }
          : current,
      );
    }
    setCompleted([]);
    setScreen("plan");
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {screen === "plan" && (
        <PlanScreen
          key="plan"
          plan={plan}
          schedule={schedule}
          onChange={setPlan}
          onStart={beginRunway}
        />
      )}
      {screen === "live" && (
        <LiveScreen
          key="live"
          plan={plan}
          schedule={schedule}
          completed={completed}
          onComplete={completeItem}
          onExit={() => setScreen("plan")}
        />
      )}
      {screen === "review" && (
        <ReviewScreen
          key="review"
          plan={plan}
          onFinish={finishReview}
        />
      )}
    </AnimatePresence>
  );
}

function ScreenFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.main
      className={`screen-frame ${className}`}
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.42, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.main>
  );
}

function LaunchScreen() {
  return (
    <main className="launch-screen">
      <motion.div
        className="brand-mark brand-mark-large"
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring}
      >
        <span />
        <i />
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
        RUNWAY
      </motion.p>
    </main>
  );
}

function Header({ quiet = false }: { quiet?: boolean }) {
  return (
    <header className={`topbar ${quiet ? "topbar-quiet" : ""}`}>
      <div className="brand-lockup">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <i />
        </div>
        <span>RUNWAY</span>
      </div>
      <p>Leave with room.</p>
    </header>
  );
}

function PlanScreen({
  plan,
  schedule,
  onChange,
  onStart,
}: {
  plan: RunwayPlan;
  schedule: ScheduleItem[];
  onChange: (plan: RunwayPlan) => void;
  onStart: () => void;
}) {
  const start = schedule[0].start;

  function patch<K extends keyof RunwayPlan>(key: K, value: RunwayPlan[K]) {
    onChange({ ...plan, [key]: value });
  }

  function updateStep(id: string, next: Partial<RunwayStep>) {
    patch(
      "steps",
      plan.steps.map((step) => (step.id === id ? { ...step, ...next } : step)),
    );
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= plan.steps.length) return;
    const next = [...plan.steps];
    [next[index], next[target]] = [next[target], next[index]];
    patch("steps", next);
  }

  function addStep() {
    patch("steps", [
      ...plan.steps,
      {
        id: `step-${Date.now()}`,
        label: "One more thing",
        minutes: 5,
        icon: "custom",
      },
    ]);
  }

  function removeStep(id: string) {
    if (plan.steps.length === 1) return;
    patch(
      "steps",
      plan.steps.filter((step) => step.id !== id),
    );
  }

  return (
    <ScreenFrame className="planner-screen">
      <Header />
      <section className="planner-hero">
        <div>
          <p className="eyebrow">A departure, worked backward</p>
          <h1>
            Make room
            <br />
            <em>before you go.</em>
          </h1>
        </div>
        <p className="hero-copy">
          Tell Runway when you need to arrive. It will reveal when to wrap up,
          get ready, gather your things, and leave.
        </p>
      </section>

      <div className="planner-grid">
        <section className="plan-form" aria-label="Plan your departure">
          <div className="form-section">
            <SectionHeading number="01" title="Where are you going?" />
            <div className="field-grid">
              <Field label="What’s happening?">
                <input
                  value={plan.eventName}
                  onChange={(event) => patch("eventName", event.target.value)}
                  placeholder="Dinner with friends"
                />
              </Field>
              <Field label="Where?">
                <input
                  value={plan.destination}
                  onChange={(event) => patch("destination", event.target.value)}
                  placeholder="Downtown"
                />
              </Field>
            </div>
            <Field label="I need to be there by">
              <input
                type="datetime-local"
                value={plan.arrival}
                onChange={(event) => patch("arrival", event.target.value)}
              />
            </Field>
          </div>

          <div className="form-section">
            <SectionHeading number="02" title="Build the runway" />
            <p className="section-copy">
              Use honest estimates. Runway will learn from what runs long.
            </p>
            <LayoutGroup>
              <div className="step-editor-list">
                <AnimatePresence initial={false}>
                  {plan.steps.map((step, index) => (
                    <motion.div
                      layout
                      key={step.id}
                      className="step-editor"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={spring}
                    >
                      <div className="step-glyph">
                        <Glyph icon={step.icon} />
                      </div>
                      <input
                        aria-label={`Step ${index + 1}`}
                        value={step.label}
                        onChange={(event) => updateStep(step.id, { label: event.target.value })}
                      />
                      <MinuteStepper
                        value={step.minutes}
                        onChange={(minutes) => updateStep(step.id, { minutes })}
                      />
                      <div className="row-actions">
                        <button
                          className="icon-button"
                          aria-label="Move step up"
                          disabled={index === 0}
                          onClick={() => moveStep(index, -1)}
                        >
                          ↑
                        </button>
                        <button
                          className="icon-button"
                          aria-label="Move step down"
                          disabled={index === plan.steps.length - 1}
                          onClick={() => moveStep(index, 1)}
                        >
                          ↓
                        </button>
                        <button
                          className="icon-button remove-button"
                          aria-label="Remove step"
                          disabled={plan.steps.length === 1}
                          onClick={() => removeStep(step.id)}
                        >
                          ×
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </LayoutGroup>
            <button className="text-button" onClick={addStep}>
              <span>＋</span> Add another step
            </button>
          </div>

          <div className="form-section compact-section">
            <SectionHeading number="03" title="Protect the arrival" />
            <div className="duration-row">
              <div>
                <span className="duration-icon"><Glyph icon="arrow" /></span>
                <span><strong>Travel</strong><small>Door to destination</small></span>
              </div>
              <MinuteStepper
                value={plan.travelMinutes}
                onChange={(value) => patch("travelMinutes", value)}
              />
            </div>
            <div className="duration-row">
              <div>
                <span className="duration-icon"><Glyph icon="pause" /></span>
                <span><strong>Breathing room</strong><small>Arrive before you must</small></span>
              </div>
              <MinuteStepper
                value={plan.bufferMinutes}
                min={0}
                onChange={(value) => patch("bufferMinutes", value)}
              />
            </div>
          </div>
        </section>

        <aside className="preview-column">
          <div className="preview-card">
            <div className="preview-topline">
              <span>{formatDate(new Date(plan.arrival).getTime())}</span>
              <span>{formatMinutes(totalRunwayMinutes(plan))} total</span>
            </div>
            <div className="start-reveal">
              <p>YOUR RUNWAY OPENS AT</p>
              <motion.strong
                key={formatClock(start)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring}
              >
                {formatClock(start)}
              </motion.strong>
              <span>to arrive by {formatClock(new Date(plan.arrival).getTime())}</span>
            </div>
            <ArcGraphic progress={0.12} />
            <Timeline schedule={schedule} />
            <button
              className="primary-button preview-cta"
              disabled={!isValidPlan(plan)}
              onClick={onStart}
            >
              <span>Start this runway</span>
              <span aria-hidden="true">→</span>
            </button>
            <p className="saved-note">Saved on this device · no account needed</p>
          </div>
        </aside>
      </div>
    </ScreenFrame>
  );
}

function LiveScreen({
  plan,
  schedule,
  completed,
  onComplete,
  onExit,
}: {
  plan: RunwayPlan;
  schedule: ScheduleItem[];
  completed: string[];
  onComplete: (id: string) => void;
  onExit: () => void;
}) {
  const [now, setNow] = useState(schedule[0].start);
  const [startedEarly, setStartedEarly] = useState(false);

  useEffect(() => {
    const immediate = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, []);

  const activeIndex = Math.min(
    schedule.findIndex((item) => !completed.includes(item.id)),
    schedule.length - 1,
  );
  const active = schedule[activeIndex] ?? schedule[schedule.length - 1];
  const waiting = activeIndex === 0 && now < active.start && !startedEarly;
  const countdown = formatCountdown((waiting ? active.start : active.end) - now);
  const timeProgress = Math.max(
    0,
    Math.min(1, (now - active.start) / Math.max(1, active.end - active.start)),
  );
  const overallProgress = Math.min(
    1,
    (completed.length + (waiting ? 0 : timeProgress)) / schedule.length,
  );

  const status = waiting
    ? "UNTIL YOUR RUNWAY OPENS"
    : countdown.late
      ? "OVER THE PLANNED TIME"
      : active.kind === "travel"
        ? "UNTIL PLANNED ARRIVAL"
        : active.kind === "buffer"
          ? "ROOM BEFORE YOU NEED TO BE THERE"
          : "LEFT FOR THIS STEP";

  const actionLabel = waiting
    ? "Start a little early"
    : active.kind === "travel"
      ? "I’m on my way"
      : active.kind === "buffer"
        ? "I’ve arrived"
        : `Done with ${active.label.toLowerCase()}`;

  function act() {
    if (waiting) {
      setStartedEarly(true);
      return;
    }
    onComplete(active.id);
  }

  return (
    <ScreenFrame className="live-screen">
      <header className="live-header">
        <button className="back-button" onClick={onExit}>
          <span aria-hidden="true">←</span> Edit runway
        </button>
        <div className="live-event">
          <strong>{plan.eventName}</strong>
          <span>{plan.destination || "Your destination"} · by {formatClock(new Date(plan.arrival).getTime())}</span>
        </div>
        <div className="brand-mark" aria-hidden="true"><span /><i /></div>
      </header>

      <div className="live-grid">
        <section className="live-focus">
          <div className="live-ambient" aria-hidden="true">
            <ArcGraphic progress={overallProgress} live />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              className="active-step"
              key={`${active.id}-${waiting}`}
              initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -20, filter: "blur(6px)" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="eyebrow live-eyebrow">
                {waiting ? "NEXT" : countdown.late ? "MOVE WHEN YOU’RE READY" : "NOW"}
              </p>
              <h1>{waiting ? `Begin with ${active.label.toLowerCase()}` : active.label}</h1>
              <div className={`countdown ${countdown.late ? "countdown-late" : ""}`}>
                {countdown.late && <span className="late-prefix">+</span>}
                <RollingClock value={countdown.text} />
              </div>
              <p className="countdown-label">{status}</p>
            </motion.div>
          </AnimatePresence>

          <div className="live-actions">
            <button className="primary-button live-cta" onClick={act}>
              <span>{actionLabel}</span>
              <span aria-hidden="true">{active.kind === "buffer" ? "✓" : "→"}</span>
            </button>
            {!waiting && active.kind !== "buffer" && (
              <p>Planned until {formatClock(active.end)}</p>
            )}
          </div>
        </section>

        <aside className="live-timeline">
          <div className="live-timeline-heading">
            <span>THE RUNWAY</span>
            <span>{completed.length}/{schedule.length}</span>
          </div>
          <div className="progress-track" aria-hidden="true">
            <motion.span animate={{ width: `${overallProgress * 100}%` }} transition={spring} />
          </div>
          <div className="live-step-list">
            {schedule.map((item, index) => {
              const done = completed.includes(item.id);
              const current = item.id === active.id;
              return (
                <motion.div
                  layout
                  key={item.id}
                  className={`live-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}
                  animate={{ opacity: done ? 0.42 : 1 }}
                >
                  <span className="live-step-dot">{done ? "✓" : index + 1}</span>
                  <div><strong>{item.label}</strong><small>{formatClock(item.start)}—{formatClock(item.end)}</small></div>
                  <span>{item.minutes}m</span>
                </motion.div>
              );
            })}
          </div>
          <p className="calm-note"><span>●</span> The plan can bend. The arrival stays protected.</p>
        </aside>
      </div>
    </ScreenFrame>
  );
}

function ReviewScreen({
  plan,
  onFinish,
}: {
  plan: RunwayPlan;
  onFinish: (longIds: string[]) => void;
}) {
  const [pace, setPace] = useState<Pace | null>(null);
  const [longIds, setLongIds] = useState<string[]>([]);

  function toggleLong(id: string) {
    setLongIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  }

  return (
    <ScreenFrame className="review-screen">
      <Header quiet />
      <section className="review-content">
        <motion.div
          className="arrival-orbit"
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...spring, delay: 0.1 }}
        >
          <motion.span
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
          >✓</motion.span>
        </motion.div>
        <p className="eyebrow">ARRIVAL LOGGED</p>
        <h1>You made room.</h1>
        <p className="review-lede">
          One quick check-in makes the next runway more honest.
        </p>

        <div className="review-block">
          <h2>How did the timing feel?</h2>
          <div className="choice-row">
            {([
              ["early", "Early"],
              ["right", "Right on time"],
              ["late", "A little late"],
            ] as [Pace, string][]).map(([value, label]) => (
              <button
                key={value}
                className={pace === value ? "selected" : ""}
                onClick={() => setPace(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="review-block">
          <h2>Did anything run long?</h2>
          <p>Selecting a step adds two minutes to its next estimate.</p>
          <div className="chip-row">
            {plan.steps.map((step) => (
              <button
                key={step.id}
                className={longIds.includes(step.id) ? "selected" : ""}
                onClick={() => toggleLong(step.id)}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>

        <button className="primary-button review-button" onClick={() => onFinish(longIds)}>
          <span>{longIds.length ? "Save what I learned" : "Finish this runway"}</span>
          <span aria-hidden="true">→</span>
        </button>
        <p className="saved-note">Your timing stays private on this device.</p>
      </section>
    </ScreenFrame>
  );
}

function SectionHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="section-heading">
      <span>{number}</span>
      <h2>{title}</h2>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function MinuteStepper({
  value,
  onChange,
  min = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
}) {
  return (
    <div className="minute-stepper">
      <button aria-label="Subtract five minutes" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 5))}>−</button>
      <span><strong>{value}</strong><small>min</small></span>
      <button aria-label="Add five minutes" onClick={() => onChange(value + 5)}>＋</button>
    </div>
  );
}

function Timeline({ schedule }: { schedule: ScheduleItem[] }) {
  return (
    <div className="timeline">
      <motion.span
        className="timeline-line"
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      />
      {schedule.map((item, index) => (
        <motion.div
          layout
          className={`timeline-item timeline-${item.kind}`}
          key={item.id}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ ...spring, delay: Math.min(index * 0.055, 0.3) }}
        >
          <span className="timeline-time">{formatClock(item.start)}</span>
          <span className="timeline-dot"><Glyph icon={item.icon} /></span>
          <span className="timeline-copy"><strong>{item.label}</strong><small>{item.minutes} min</small></span>
        </motion.div>
      ))}
      <motion.div
        className="timeline-arrival"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <span>{formatClock(schedule[schedule.length - 1].end)}</span>
        <i />
        <strong>Be there</strong>
      </motion.div>
    </div>
  );
}

function ArcGraphic({ progress, live = false }: { progress: number; live?: boolean }) {
  const reduceMotion = useReducedMotion();
  const x = 28 + Math.min(1, Math.max(0, progress)) * 284;
  const y = 96 - Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 54;
  return (
    <svg
      className={`arc-graphic ${live ? "arc-live" : ""}`}
      viewBox="0 0 340 120"
      role="img"
      aria-label="Runway progress arc"
    >
      {[0, 10, 20].map((offset, index) => (
        <motion.path
          key={offset}
          d={`M 20 ${102 + offset / 4} C 92 ${20 + offset}, 248 ${20 + offset}, 320 ${102 + offset / 4}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={index === 0 ? 1.6 : 0.8}
          opacity={index === 0 ? 0.34 : 0.14}
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
      <motion.circle
        cx={x}
        cy={y}
        r="6"
        fill="var(--signal)"
        animate={{ cx: x, cy: y }}
        transition={spring}
      />
      <motion.circle
        cx={x}
        cy={y}
        r="13"
        fill="none"
        stroke="var(--signal)"
        strokeWidth="1"
        animate={{ cx: x, cy: y, opacity: reduceMotion ? 0.3 : [0.1, 0.45, 0.1], scale: reduceMotion ? 1 : [0.8, 1.35, 0.8] }}
        transition={reduceMotion ? spring : { cx: spring, cy: spring, opacity: { duration: 2.4, repeat: Infinity }, scale: { duration: 2.4, repeat: Infinity } }}
      />
    </svg>
  );
}

function RollingClock({ value }: { value: string }) {
  return (
    <span className="rolling-clock" aria-label={value}>
      {value.split("").map((char, index) =>
        char === ":" ? (
          <span className="clock-colon" key={`colon-${index}`}>:</span>
        ) : (
          <span className="digit-window" key={`digit-${index}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={char}
                initial={{ y: "70%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "-70%", opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        ),
      )}
    </span>
  );
}

function Glyph({ icon }: { icon: StepIcon | "arrow" | "pause" }) {
  const paths: Record<typeof icon, ReactNode> = {
    spark: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6 6 2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/></>,
    shirt: <path d="m8 5 4-2 4 2 4 3-3 3v10H7V11L4 8l4-3Z" />,
    bag: <><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></>,
    check: <><path d="M5 13l4 4L19 7"/><path d="M4 4h16v16H4z" opacity=".28"/></>,
    custom: <><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></>,
    arrow: <><path d="M4 12h15"/><path d="m14 7 5 5-5 5"/></>,
    pause: <><path d="M9 7v10M15 7v10"/><circle cx="12" cy="12" r="9" opacity=".25"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[icon]}</svg>;
}
