import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Retain hook state across explicit renders while exercising the real section
// handlers and scoring. Browser focus, animation, and search results are outside
// this harness; the existing tab tests cover the spotlight's static ARIA wiring.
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
  id?: string;
  role?: string;
  type?: string;
  href?: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
  "aria-pressed"?: boolean;
  "aria-selected"?: boolean;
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

const covers = [
  { id: "david-gray", artist: "David Gray", query: "David+Gray" },
  { id: "himalaya-records", artist: "Himalaya Records", query: "Himalaya+Records" },
  { id: "billy-rubin-trio", artist: "Billy Rubin Trio", query: "Billy+Rubin+Trio" },
  { id: "nena", artist: "Nena", query: "Nena" },
  { id: "choir-choir-choir", artist: "Choir! Choir! Choir!", query: "Choir+Choir+Choir" },
] as const;

let render: () => ReactNode;
const view = () => { hooks.cursor = 0; return elements(render()); };
const questions = () => view().filter((element) => element.type === "fieldset");
const options = (question: ReactNode) => elements(question).filter((element) => element.type === "button");
const result = () => view().find((element) => element.type === "aside" && !element.props.id)!;
const spotlight = () => view().find((element) => element.props.id === "cover-panel")!;
const heading = (node: ReactNode) => text(elements(node).find((element) => element.type === "h3" || element.type === "h4"));
const progress = () => view().filter((element) => element.type === "p").map(text).find((value) =>
  value.startsWith("Pick the mood cues") || value.startsWith("Answered "),
);
const answer = (questionIndex: number, optionIndex: number) => options(questions()[questionIndex])[optionIndex].props.onClick!();
const reset = () => elements(result()).find((element) => element.type === "button" && text(element) === "Reset prompts")!.props.onClick!();

function expectSpotlight(index: number) {
  expect(heading(spotlight())).toBe(covers[index].artist);
  const tabs = view().filter((element) => element.props.role === "tab");
  expect(tabs.filter((tab) => tab.props["aria-selected"])).toHaveLength(1);
  expect(tabs[index].props["aria-selected"]).toBe(true);
}

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "CoverVersionsSection",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
});

describe("Cover Version Matchmaker interaction", () => {
  it("starts with three labeled, unselected prompts and withholds the recommendation", () => {
    expect(questions()).toHaveLength(3);
    for (const question of questions()) {
      const legends = elements(question).filter((element) => element.type === "legend");
      expect(legends).toHaveLength(1);
      expect(text(legends[0])).not.toBe("");
      expect(options(question)).toHaveLength(5);
      expect(options(question).every((option) => option.props.type === "button" && option.props["aria-pressed"] === false)).toBe(true);
    }
    expect(progress()).toContain("Pick the mood cues");
    expect(heading(result())).toContain("after the third pick");
    expect(elements(result()).some((element) => element.type === "a" || element.type === "button")).toBe(false);
    expectSpotlight(0);
  });

  it.each(covers.map((cover, index) => ({ ...cover, index })))(
    "recommends $artist after the third answer and synchronizes its search link and spotlight",
    ({ artist, query, index }) => {
      for (let questionIndex = 0; questionIndex < 3; questionIndex++) {
        answer(questionIndex, index);
        expect(progress()).toBe(`Answered ${questionIndex + 1} of 3 prompts.`);
        const selected = options(questions()[questionIndex]).filter((option) => option.props["aria-pressed"]);
        expect(selected).toHaveLength(1);
        expect(options(questions()[questionIndex])[index].props["aria-pressed"]).toBe(true);
        if (questionIndex < 2) {
          expect(elements(result()).some((element) => element.type === "a")).toBe(false);
          expectSpotlight(0);
        }
      }
      expect(heading(result())).toBe(artist);
      expectSpotlight(index);
      const links = elements(result()).filter((element) => element.type === "a");
      expect(links).toHaveLength(1);
      expect(links[0].props.href).toBe(`https://www.youtube.com/results?search_query=${query}+Friday+I%27m+In+Love`);
      expect(links[0].props.target).toBe("_blank");
      expect(links[0].props.rel).toBe("noopener noreferrer");
      const spotlightLink = elements(spotlight()).find((element) => element.type === "a")!;
      expect(spotlightLink.props.href).toBe(links[0].props.href);
      expect(text(spotlightLink)).toBe(text(links[0]));
    },
  );

  it("replaces a prompt answer without inflating progress or retaining the old vote", () => {
    answer(0, 0);
    answer(0, 4);
    expect(progress()).toBe("Answered 1 of 3 prompts.");
    expect(options(questions()[0]).map((option) => option.props["aria-pressed"])).toEqual([false, false, false, false, true]);
    expect(elements(result()).some((element) => element.type === "a")).toBe(false);
    answer(1, 0);
    answer(2, 4);
    expect(heading(result())).toBe("Choir! Choir! Choir!");
    expectSpotlight(4);
  });

  it.each([
    { picks: [4, 2, 3], order: [2, 0, 1], winner: 2 },
    { picks: [3, 4, 2], order: [1, 2, 0], winner: 2 },
    { picks: [4, 1, 0], order: [0, 2, 1], winner: 0 },
  ])("resolves a three-way tie independently of answer order: $picks", ({ picks, order, winner }) => {
    for (const questionIndex of order) answer(questionIndex, picks[questionIndex]);
    expect(progress()).toBe("Answered 3 of 3 prompts.");
    expect(heading(result())).toBe(covers[winner].artist);
    expectSpotlight(winner);
  });

  it("recomputes a completed match after an edit instead of keeping a stale recommendation", () => {
    answer(0, 1);
    answer(1, 1);
    answer(2, 3);
    expect(heading(result())).toBe("Himalaya Records");
    answer(0, 3);
    expect(progress()).toBe("Answered 3 of 3 prompts.");
    expect(heading(result())).toBe("Nena");
    expectSpotlight(3);
    expect(elements(result()).find((element) => element.type === "a")!.props.href).toContain("search_query=Nena+");
  });

  it("lets visitors explore a different spotlight without changing their match answers", () => {
    for (let index = 0; index < 3; index++) answer(index, 2);
    view().find((element) => element.props.id === "cover-tab-nena")!.props.onClick!();
    expectSpotlight(3);
    expect(heading(result())).toBe("Billy Rubin Trio");
    expect(questions().every((question) => options(question)[2].props["aria-pressed"])).toBe(true);
    answer(0, 2);
    expectSpotlight(2);
  });

  it("resets prompts and result links, preserves the browsing spotlight, and supports a fresh match", () => {
    for (let index = 0; index < 3; index++) answer(index, 4);
    reset();
    expect(progress()).toContain("Pick the mood cues");
    expect(questions().flatMap(options).every((option) => option.props["aria-pressed"] === false)).toBe(true);
    expect(elements(result()).some((element) => element.type === "a" || element.type === "button")).toBe(false);
    expectSpotlight(4);
    answer(2, 1);
    answer(0, 1);
    expect(progress()).toBe("Answered 2 of 3 prompts.");
    expect(elements(result()).some((element) => element.type === "a")).toBe(false);
    expectSpotlight(4);
    answer(1, 1);
    expect(heading(result())).toBe("Himalaya Records");
    expectSpotlight(1);
  });
});
