import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Retain section state and invoke real handlers; this does not simulate browser DOM events.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useRef: () => ({ current: null }),
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => { hooks.values[index] = value; }];
  },
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag) => tag }),
  AnimatePresence: "div",
  useReducedMotion: () => true,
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

type KeyEvent = {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  preventDefault: () => void;
  currentTarget: { parentElement: { querySelectorAll: () => { focus: () => void }[] } };
};
type Props = {
  children?: ReactNode;
  id?: string;
  role?: string;
  tabIndex?: number;
  "aria-label"?: string;
  "aria-orientation"?: string;
  "aria-selected"?: boolean;
  "aria-controls"?: string;
  "aria-labelledby"?: string;
  onClick?: () => void;
  onKeyDown?: (event: KeyEvent) => void;
};
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}
let render: () => ReactNode;
function view() {
  hooks.cursor = 0;
  return elements(render());
}
const tablist = () => view().find((element) =>
  element.props["aria-label"] === "Friday I'm in Love release milestones",
)!;
const tabs = () => elements(tablist()).filter((element) => element.props.role === "tab");
function expectSelection(index: number) {
  const currentTabs = tabs();
  const panels = view().filter((element) => element.props.role === "tabpanel" &&
    element.props["aria-labelledby"] === currentTabs[index].props.id);
  expect(panels).toHaveLength(1);
  expect(panels[0].props.tabIndex).toBe(0);
  currentTabs.forEach((tab, tabIndex) => {
    expect(tab.props["aria-selected"]).toBe(tabIndex === index);
    expect(tab.props.tabIndex).toBe(tabIndex === index ? 0 : -1);
    expect(tab.props["aria-controls"]).toBe(panels[0].props.id);
  });
  return panels[0];
}
function press(index: number, key: string, modifiers = {}) {
  const targets = tabs().map(() => ({ focus: vi.fn() }));
  const event = {
    key, altKey: false, ctrlKey: false, metaKey: false, ...modifiers,
    preventDefault: vi.fn(),
    currentTarget: { parentElement: { querySelectorAll: () => targets } },
  };
  expect(tabs()[index].props.onKeyDown).toBeTypeOf("function");
  tabs()[index].props.onKeyDown!(event);
  return { targets, event };
}
beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  render = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "SongSnapshotSection",
  )!.type as () => ReactNode;
  hooks.values = [];
});

describe("Release Glow Trail keyboard access", () => {
  it("connects every vertical tab to the same reachable panel after selection", () => {
    expect(tablist().props["aria-orientation"]).toBe("vertical");
    expect(tabs()).toHaveLength(4);
    const initialPanel = expectSelection(1);
    for (let index = 0; index < tabs().length; index++) {
      tabs()[index].props.onClick!();
      const panel = expectSelection(index);
      expect(panel.props.id).toBe(initialPanel.props.id);
      if (index !== 1) expect(panel.props.children).not.toEqual(initialPanel.props.children);
    }
  });

  it.each([
    [0, "ArrowDown", 1], [1, "ArrowDown", 2], [3, "ArrowDown", 0],
    [0, "ArrowUp", 3], [2, "ArrowUp", 1], [1, "End", 3], [3, "Home", 0],
  ])("moves focus and selection from %i with %s to %i", (start, key, next) => {
    tabs()[start].props.onClick!();
    const { targets, event } = press(start, key);
    expectSelection(next);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    targets.forEach((target, index) => expect(target.focus).toHaveBeenCalledTimes(index === next ? 1 : 0));
  });

  it.each([
    ["Tab", {}], ["ArrowLeft", {}], ["ArrowRight", {}],
    ["ArrowDown", { altKey: true }], ["Home", { ctrlKey: true }], ["End", { metaKey: true }],
  ])("leaves %s and its modifiers to the browser when appropriate", (key, modifiers) => {
    const { targets, event } = press(1, key, modifiers);
    expectSelection(1);
    expect(event.preventDefault).not.toHaveBeenCalled();
    targets.forEach((target) => expect(target.focus).not.toHaveBeenCalled());
  });
});
