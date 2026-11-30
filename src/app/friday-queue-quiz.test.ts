import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FridayQueueMood } from "../lib/friday-quiz";
import Home from "./page";

// Retain state across explicit renders and invoke the real section handlers.
// This exercises answer/result wiring, not browser radio events or live regions.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => {
      hooks.values[index] = typeof value === "function" ? value(hooks.values[index]) : value;
    }];
  },
  useRef: () => ({ current: null }),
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

type ElementProps = {
  children?: ReactNode;
  type?: string;
  name?: string;
  checked?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  onChange?: () => void;
  onClick?: () => void;
  "aria-live"?: string;
  "data-result"?: FridayQueueMood;
};

function elements(node: ReactNode): ReactElement<ElementProps>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<ElementProps>(node)) return [];
  return [node, ...elements(node.props.children)];
}

function text(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (isValidElement<ElementProps>(node)) return text(node.props.children);
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}

let render: () => ReactNode;
const view = () => { hooks.cursor = 0; return elements(render()); };
const questions = () => view().filter((element) => element.type === "fieldset");
const radios = (question: ReactNode) => elements(question).filter((element) => element.props.type === "radio");
const result = () => view().find((element) => element.type === "aside")!;
const progress = () => view().filter((element) => element.type === "p").map(text).find((value) =>
  value.startsWith("Start anywhere.") || value.startsWith("Answered "),
);

function answer(question: ReactNode, mood: FridayQueueMood) {
  const option = elements(question).find((element) =>
    element.type === "label" && element.props["data-result"] === mood,
  )!;
  radios(option)[0].props.onChange!();
}

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "FridayQueueQuizSection",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
});

describe("Friday Queue Quiz interaction", () => {
  it("starts with four named, unselected radio groups and no result links", () => {
    expect(questions()).toHaveLength(4);
    const names = questions().map((question) => {
      expect(elements(question).filter((element) => element.type === "legend")).toHaveLength(1);
      const inputs = radios(question);
      expect(inputs).toHaveLength(4);
      expect(inputs.every((input) => input.props.checked === false)).toBe(true);
      expect(new Set(inputs.map((input) => input.props.name)).size).toBe(1);
      expect(inputs[0].props.name).toBeTruthy();
      return inputs[0].props.name;
    });
    expect(new Set(names).size).toBe(4);
    expect(progress()).toContain("Start anywhere.");
    expect(result().props["data-result"]).toBeUndefined();
    expect(text(result())).toContain("Your Friday route is waiting.");
    expect(elements(result()).filter((element) => element.type === "a")).toHaveLength(0);
  });

  it.each([
    ["lift-off", "Lift-Off", "Just Like Heaven"],
    ["twilight", "Twilight", "Plainsong"],
    ["glitter", "Glitter", "Close to Me"],
    ["afterglow", "Afterglow", "Lovesong"],
  ] as const)("reveals the %s recommendation only after four answers", (mood, label, track) => {
    for (let index = 0; index < 4; index++) {
      answer(questions()[index], mood);
      expect(progress()).toBe(`Answered ${index + 1} of 4 questions.`);
      expect(radios(questions()[index]).filter((input) => input.props.checked)).toHaveLength(1);
      if (index < 3) expect(result().props["data-result"]).toBeUndefined();
    }
    expect(result().props["data-result"]).toBe(mood);
    expect(result().props["aria-live"]).toBe("polite");
    expect(text(elements(result()).find((element) => element.type === "h3"))).toBe(`${label} Friday`);
    expect(elements(result()).filter((element) => element.type === "dd").map(text)).toContain(track);
    const links = elements(result()).filter((element) => element.type === "a");
    expect(links.map((link) => link.props.href)).toEqual([
      "#friday-cure-queue",
      `https://open.spotify.com/search/The%20Cure%20${encodeURIComponent(track)}`,
    ]);
    expect(text(links[1])).toBe(`Search ${track}`);
    expect(links[1].props.target).toBe("_blank");
    expect(links[1].props.rel).toBe("noopener noreferrer");
  });

  it("replaces an answer without inflating progress or prematurely showing a result", () => {
    answer(questions()[0], "lift-off");
    answer(questions()[0], "twilight");
    expect(progress()).toBe("Answered 1 of 4 questions.");
    const selected = elements(questions()[0]).filter((element) =>
      element.type === "label" && radios(element)[0].props.checked,
    );
    expect(selected).toHaveLength(1);
    expect(selected[0].props["data-result"]).toBe("twilight");
    expect(result().props["data-result"]).toBeUndefined();
    for (const index of [1, 2, 3]) answer(questions()[index], "twilight");
    expect(result().props["data-result"]).toBe("twilight");
  });

  it("keeps answers from one render and resolves an out-of-order tie deterministically", () => {
    const initialQuestions = questions();
    answer(initialQuestions[3], "glitter");
    answer(initialQuestions[1], "twilight");
    answer(initialQuestions[2], "glitter");
    answer(initialQuestions[0], "twilight");
    expect(progress()).toBe("Answered 4 of 4 questions.");
    expect(questions().every((question) => radios(question).filter((input) => input.props.checked).length === 1)).toBe(true);
    expect(result().props["data-result"]).toBe("twilight");
    answer(questions()[0], "glitter");
    expect(progress()).toBe("Answered 4 of 4 questions.");
    expect(result().props["data-result"]).toBe("glitter");
    expect(text(result())).toContain("Close to Me");
    expect(text(result())).not.toContain("Plainsong");
  });

  it("resets selections, progress, and result links and allows a fresh recommendation", () => {
    for (const question of questions()) answer(question, "afterglow");
    expect(result().props["data-result"]).toBe("afterglow");
    view().find((element) => element.type === "button" && text(element) === "Reset Quiz")!.props.onClick!();
    expect(questions().flatMap(radios).every((input) => input.props.checked === false)).toBe(true);
    expect(progress()).toContain("Start anywhere.");
    expect(result().props["data-result"]).toBeUndefined();
    expect(elements(result()).filter((element) => element.type === "a")).toHaveLength(0);
    expect(view().some((element) => element.type === "button" && text(element) === "Reset Quiz")).toBe(false);
    for (const question of questions()) answer(question, "lift-off");
    expect(result().props["data-result"]).toBe("lift-off");
    expect(text(result())).toContain("Just Like Heaven");
  });
});
