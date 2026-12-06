import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

const hooks = vi.hoisted(() => ({
  value: undefined as unknown,
  effect: undefined as (() => void | (() => void)) | undefined,
}));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => [hooks.value ?? initial, (value: unknown) => { hooks.value = value; }],
  useEffect: (effect: () => void | (() => void)) => { hooks.effect = effect; },
  useRef: () => ({ current: null }),
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag) => tag }),
  AnimatePresence: "div",
  useReducedMotion: () => false,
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

type Props = { children?: ReactNode; href?: string; "aria-current"?: string };
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}

let render: () => ReactNode;
let notify: IntersectionObserverCallback;
let observer: IntersectionObserver;
let cleanup: (() => void) | void;
const observe = vi.fn();
const disconnect = vi.fn();
const sections = new Map<string, HTMLElement>();
const view = () => elements(render());
const links = () => view().filter((element) => element.type === "a");
const ids = () => links().map((element) => element.props.href!.slice(1));
const activeId = () => {
  const active = links().filter((element) => element.props["aria-current"] === "location");
  expect(active).toHaveLength(1);
  return active[0].props.href!.slice(1);
};
const rect: DOMRectReadOnly = {
  x: 0, y: 0, width: 100, height: 100, top: 0, right: 100, bottom: 100, left: 0,
  toJSON: () => ({}),
};
const entry = (id: string, ratio: number, isIntersecting = true): IntersectionObserverEntry => ({
  target: sections.get(id)!, intersectionRatio: ratio, isIntersecting,
  boundingClientRect: rect, intersectionRect: rect, rootBounds: rect, time: 0,
});
const emit = (...entries: IntersectionObserverEntry[]) => notify(entries, observer);
const mount = () => { view(); cleanup = hooks.effect?.(); };

beforeEach(() => {
  hooks.value = undefined;
  hooks.effect = undefined;
  cleanup = undefined;
  observe.mockClear();
  disconnect.mockClear();
  sections.clear();
  const component = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "FridayMixtapeNavigator",
  )!;
  render = component.type as () => ReactNode;
  ids().forEach((id) => sections.set(id, { id } as HTMLElement));
  vi.stubGlobal("document", { getElementById: (id: string) => sections.get(id) ?? null });
  vi.stubGlobal("IntersectionObserver", class {
    observe = observe;
    disconnect = disconnect;
    constructor(callback: IntersectionObserverCallback) {
      notify = callback;
      observer = this as unknown as IntersectionObserver;
    }
  });
});
afterEach(() => {
  cleanup?.();
  vi.unstubAllGlobals();
});

describe("Quick Jump section tracking", () => {
  it("keeps a still-visible section active when a less-visible section enters", () => {
    mount();
    const [first, second] = ids();
    emit(entry(first, 0.5));
    emit(entry(second, 0.2));
    expect(activeId()).toBe(first);
  });

  it("returns to a still-visible section when the spotlighted section leaves", () => {
    mount();
    const [first, second] = ids();
    emit(entry(first, 0.3), entry(second, 0.5));
    expect(activeId()).toBe(second);
    emit(entry(second, 0, false));
    expect(activeId()).toBe(first);
  });

  it("updates stored ratios, synchronizes spotlight copy, and retains context in gaps", () => {
    mount();
    const [first, second] = ids();
    const initialCopy = view().filter((element) => element.type === "p").map((element) => element.props.children);
    emit(entry(first, 0.5), entry(second, 0.3));
    emit(entry(first, 0.2));
    expect(activeId()).toBe(second);
    const spotlightCopy = view().filter((element) => element.type === "p").map((element) => element.props.children);
    expect(spotlightCopy).not.toEqual(initialCopy);
    emit(entry(first, 0, false), entry(second, 0, false));
    expect(activeId()).toBe(second);
    emit(entry(first, 0.01));
    expect(activeId()).toBe(first);
    expect(view().filter((element) => element.type === "p").map((element) => element.props.children)).toEqual(initialCopy);
  });

  it("observes available jump destinations and disconnects on cleanup", () => {
    const missing = ids()[1];
    sections.delete(missing);
    mount();
    expect(observe.mock.calls.map(([section]) => section.id)).toEqual(ids().filter((id) => id !== missing));
    cleanup?.();
    cleanup = undefined;
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it.each(["unsupported observer", "missing destinations"])("keeps anchor navigation usable with %s", (scenario) => {
    if (scenario === "unsupported observer") vi.stubGlobal("IntersectionObserver", undefined);
    else sections.clear();
    const destinations = ids();
    mount();
    expect(ids()).toEqual(destinations);
    expect(activeId()).toBe(destinations[0]);
    expect(observe).not.toHaveBeenCalled();
  });
});
