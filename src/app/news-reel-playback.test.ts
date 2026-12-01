import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Retain state and commit changed effects between explicit renders. These tests
// drive real handlers and timers, not browser focus events or animation.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  reducedMotion: false,
  effect: undefined as (() => void | (() => void)) | undefined,
  dependencies: [] as unknown[],
}));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => {
      hooks.values[index] = typeof value === "function" ? value(hooks.values[index]) : value;
    }];
  },
  useEffect: (effect: () => void | (() => void), dependencies: unknown[]) => {
    hooks.effect = effect;
    hooks.dependencies = dependencies;
  },
  useRef: () => ({ current: null }),
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag) => tag }),
  AnimatePresence: "div",
  useReducedMotion: () => hooks.reducedMotion,
  useScroll: () => ({ scrollYProgress: 0 }),
  useTransform: () => 0,
}));
vi.mock("@/lib/friday-countdown", () => import("../lib/friday-countdown"));
vi.mock("@/components/friday-countdown-display", () => import("../components/friday-countdown-display"));
vi.mock("@/components/day-progress-display", () => import("../components/day-progress-display"));
vi.mock("@/app/page.module.css", () => ({ default: {} }));
vi.mock("@/lib/friday-quiz", () => import("../lib/friday-quiz"));
vi.mock("@/lib/tab-keyboard", () => import("../lib/tab-keyboard"));
vi.mock("@/lib/visible-clock", () => import("../lib/visible-clock"));
vi.mock("@/components/chord-midi-player", () => ({
  ChordMidiPlayer: () => null,
  CHORD_PROGRESSION_MIDI_IDS: ["verse", "chorus", "bridge"],
}));

type ElementProps = {
  children?: ReactNode;
  href?: string;
  onClick?: () => void;
  onFocus?: () => void;
  disabled?: boolean;
  "aria-live"?: string;
  "aria-label"?: string;
  "aria-pressed"?: boolean;
};

function elements(node: ReactNode): ReactElement<ElementProps>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<ElementProps>(node)) return [];
  return [node, ...elements(node.props.children)];
}

let render: () => ReactNode;
let committedDependencies: unknown[] | undefined;
let cleanup: (() => void) | void;
const view = () => {
  hooks.cursor = 0;
  const tree = elements(render());
  if (!committedDependencies || hooks.dependencies.some((value, index) =>
    !Object.is(value, committedDependencies![index]),
  )) {
    cleanup?.();
    cleanup = hooks.effect?.();
    committedDependencies = [...hooks.dependencies];
  }
  return tree;
};
const source = () => view().find((element) => element.type === "a")!;
const button = (label: string) => view().find((element) =>
  element.type === "button" && element.props.children === label,
)!;
const click = (label: string) => { button(label).props.onClick!(); view(); };
const advance = (ms: number) => { vi.advanceTimersByTime(ms); view(); };
const focusSource = () => { source().props.onFocus?.(); view(); };
const liveMode = () => view().find((element) => element.type === "article")!.props["aria-live"];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { setInterval, clearInterval });
  hooks.values = [];
  hooks.cursor = 0;
  hooks.reducedMotion = false;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "NewsTicker",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
  committedDependencies = undefined;
  cleanup = undefined;
});
afterEach(() => {
  cleanup?.();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("News Reel playback", () => {
  it("keeps a focused source available until rotation is explicitly resumed", () => {
    const originalHref = source().props.href;
    advance(4000);
    focusSource();
    expect(button("Resume")).toBeDefined();
    expect(liveMode()).toBe("polite");
    expect(vi.getTimerCount()).toBe(0);
    advance(20000);
    expect(source().props.href).toBe(originalHref);

    // Another render (including one after focus leaves) must not restart it.
    view();
    expect(vi.getTimerCount()).toBe(0);
    click("Resume");
    expect(liveMode()).toBe("off");
    expect(vi.getTimerCount()).toBe(1);
    advance(4999);
    expect(source().props.href).toBe(originalHref);
    advance(1);
    expect(source().props.href).not.toBe(originalHref);
  });

  it("lets a visitor browse sources manually while focus has paused rotation", () => {
    const originalHref = source().props.href;
    focusSource();
    click("Next");
    const nextHref = source().props.href;
    expect(nextHref).not.toBe(originalHref);
    advance(10000);
    expect(source().props.href).toBe(nextHref);
    click("Previous");
    expect(source().props.href).toBe(originalHref);
    const markers = view().filter((element) => element.props["aria-label"]?.startsWith("Show headline"));
    markers[2].props.onClick!();
    expect(source().props.href).not.toBe(originalHref);
    const updatedMarkers = view().filter((element) => element.props["aria-label"]?.startsWith("Show headline"));
    expect(updatedMarkers.map((element) => element.props["aria-pressed"])).toEqual([false, false, true]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("pauses again when a resumed reel source receives focus", () => {
    focusSource();
    click("Resume");
    advance(5000);
    const focusedHref = source().props.href;
    focusSource();
    advance(10000);
    expect(source().props.href).toBe(focusedHref);
    expect(button("Resume")).toBeDefined();
  });

  it("preserves five-second autoplay, wrapping, and the manual pause control", () => {
    const originalHref = source().props.href;
    advance(4999);
    expect(source().props.href).toBe(originalHref);
    advance(1);
    expect(source().props.href).not.toBe(originalHref);
    advance(10000);
    expect(source().props.href).toBe(originalHref);
    click("Pause");
    advance(10000);
    expect(source().props.href).toBe(originalHref);
    click("Resume");
    advance(5000);
    expect(source().props.href).not.toBe(originalHref);
  });

  it("keeps autoplay off for reduced motion while preserving manual navigation", () => {
    hooks.reducedMotion = true;
    const originalHref = source().props.href;
    focusSource();
    expect(button("Motion Off").props.disabled).toBe(true);
    expect(liveMode()).toBe("polite");
    advance(15000);
    expect(source().props.href).toBe(originalHref);
    expect(vi.getTimerCount()).toBe(0);
    click("Next");
    expect(source().props.href).not.toBe(originalHref);
  });

  it("cleans up the active autoplay timer on unmount", () => {
    view();
    expect(vi.getTimerCount()).toBe(1);
    cleanup?.();
    cleanup = undefined;
    expect(vi.getTimerCount()).toBe(0);
  });
});
