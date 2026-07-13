export type StepIcon = "spark" | "shirt" | "bag" | "check" | "custom";

export type RunwayStep = {
  id: string;
  label: string;
  minutes: number;
  icon: StepIcon;
};

export type RunwayPlan = {
  eventName: string;
  destination: string;
  arrival: string;
  travelMinutes: number;
  bufferMinutes: number;
  steps: RunwayStep[];
};

export type ScheduleItem = {
  id: string;
  label: string;
  minutes: number;
  start: number;
  end: number;
  kind: "prep" | "travel" | "buffer";
  icon: StepIcon | "arrow" | "pause";
};

const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const shortDate = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toLocalInput(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createDefaultPlan(now = new Date()): RunwayPlan {
  const arrival = new Date(now);
  arrival.setSeconds(0, 0);
  arrival.setMinutes(Math.ceil((arrival.getMinutes() + 100) / 5) * 5);

  return {
    eventName: "Dinner with friends",
    destination: "Downtown",
    arrival: toLocalInput(arrival),
    travelMinutes: 24,
    bufferMinutes: 10,
    steps: [
      { id: "reset", label: "Wrap up what you’re doing", minutes: 5, icon: "spark" },
      { id: "ready", label: "Get ready", minutes: 22, icon: "shirt" },
      { id: "gather", label: "Gather the essentials", minutes: 8, icon: "bag" },
      { id: "check", label: "Shoes on & final check", minutes: 5, icon: "check" },
    ],
  };
}

export function buildSchedule(plan: RunwayPlan): ScheduleItem[] {
  const target = new Date(plan.arrival).getTime();
  const plannedArrival = target - plan.bufferMinutes * 60_000;
  const leaveAt = plannedArrival - plan.travelMinutes * 60_000;
  const prepMinutes = plan.steps.reduce((sum, step) => sum + step.minutes, 0);
  let cursor = leaveAt - prepMinutes * 60_000;

  const prep = plan.steps.map<ScheduleItem>((step) => {
    const start = cursor;
    const end = start + step.minutes * 60_000;
    cursor = end;
    return { ...step, start, end, kind: "prep" };
  });

  const travel: ScheduleItem = {
    id: "travel",
    label: plan.destination ? `Travel to ${plan.destination}` : "Travel",
    minutes: plan.travelMinutes,
    start: leaveAt,
    end: plannedArrival,
    kind: "travel",
    icon: "arrow",
  };

  const buffer: ScheduleItem = {
    id: "buffer",
    label: "Breathing room",
    minutes: plan.bufferMinutes,
    start: plannedArrival,
    end: target,
    kind: "buffer",
    icon: "pause",
  };

  return [...prep, travel, buffer];
}

export function formatClock(timestamp: number) {
  return clock.format(new Date(timestamp));
}

export function formatDate(timestamp: number) {
  return shortDate.format(new Date(timestamp));
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

export function formatCountdown(deltaMs: number) {
  const late = deltaMs < 0;
  const seconds = Math.max(0, Math.floor(Math.abs(deltaMs) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return {
    late,
    text: `${pad(hours)}:${pad(minutes)}:${pad(secs)}`,
  };
}

export function totalRunwayMinutes(plan: RunwayPlan) {
  return (
    plan.steps.reduce((sum, step) => sum + step.minutes, 0) +
    plan.travelMinutes +
    plan.bufferMinutes
  );
}

export function isValidPlan(plan: RunwayPlan) {
  return (
    plan.eventName.trim().length > 0 &&
    Number.isFinite(new Date(plan.arrival).getTime()) &&
    plan.steps.length > 0 &&
    plan.steps.every((step) => step.label.trim() && step.minutes > 0) &&
    plan.travelMinutes > 0 &&
    plan.bufferMinutes >= 0
  );
}
