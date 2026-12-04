import { isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Exercise the real selection handlers and comparison output with retained hook
// state. This harness does not simulate browser focus, effects, or animation.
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
  style?: CSSProperties;
  onClick?: () => void;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-pressed"?: boolean;
  "aria-selected"?: boolean;
  "data-direction"?: string;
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

const eras = ["Wish Rush", "Festival Pop", "Marathon Night", "Lost World Glow"];
let render: () => ReactNode;
const view = () => { hooks.cursor = 0; return elements(render()); };
const tabs = () => view().filter((element) => element.props.role === "tab");
const board = () => view().find((element) => element.props["aria-labelledby"] === "tour-contrast-board-title")!;
const comparisonButtons = () => elements(board()).filter((element) => element.type === "button");
const selectCurrent = (index: number) => tabs()[index].props.onClick!();
const selectComparison = (index: number) => comparisonButtons()[index].props.onClick!();
const paragraphs = (node: ReactNode) => elements(node).filter((element) => element.type === "p").map(text);

function expectSelections(current: number, comparison: number) {
  expect(tabs().map((tab) => tab.props["aria-selected"])).toEqual(eras.map((_, index) => index === current));
  expect(comparisonButtons().map((button) => button.props["aria-pressed"])).toEqual(eras.map((_, index) => index === comparison));
  expect(paragraphs(board())).toContain(`${eras[current]} vs ${eras[comparison]}`);
}

function expectRows(values: readonly (readonly [number, number, string, string])[]) {
  const rows = elements(board()).filter((element) => element.type === "li");
  expect(rows).toHaveLength(4);
  expect(rows.map((row) => paragraphs(row)[0])).toEqual([
    "Chorus burst", "Setlist contrast", "Crowd release", "Tender glow",
  ]);
  for (const [index, row] of rows.entries()) {
    const [current, comparison, delta, direction] = values[index];
    const descendants = elements(row);
    const badge = descendants.find((element) => element.props["data-direction"] !== undefined)!;
    expect(text(badge)).toBe(delta);
    expect(badge.props["data-direction"]).toBe(direction);
    expect(descendants.filter((element) => element.type === "span" && /^\d\/5$/.test(text(element))).map(text))
      .toEqual([`${current}/5`, `${comparison}/5`]);
    expect(descendants.filter((element) => element.props.style?.width !== undefined).map((element) => element.props.style?.width))
      .toEqual([`${current * 20}%`, `${comparison * 20}%`]);
  }
}

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "TourLiveMomentsSection",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
});

describe("Era Contrast Board interaction", () => {
  it("starts with Wish Rush against Lost World Glow and explains positive, negative, and equal differences", () => {
    expectSelections(0, 3);
    expect(comparisonButtons()).toHaveLength(4);
    expect(comparisonButtons().every((button) => button.props.type === "button")).toBe(true);
    expectRows([[4, 3, "+1", "up"], [4, 2, "+2", "up"], [4, 4, "0", "even"], [2, 5, "-3", "down"]]);
    const copy = paragraphs(board());
    expect(copy).toContain("Wish Rush pushes tender glow 3 steps closer to pure rush than Lost World Glow.");
    expect(copy).toContain("This era pushes harder toward big beacon.");
    expect(copy).toContain("This era pushes harder toward hard pivot.");
    expect(copy).toContain("This part of the live feel lands almost the same in both eras.");
    expect(copy).toContain("This era sits closer to pure rush.");
  });

  it("reverses the signs, bars, and strongest-shift direction when the eras are swapped", () => {
    selectCurrent(3);
    selectComparison(0);
    expectSelections(3, 0);
    expectRows([[3, 4, "-1", "down"], [2, 4, "-2", "down"], [4, 4, "0", "even"], [5, 2, "+3", "up"]]);
    expect(paragraphs(board())).toContain("Lost World Glow pushes tender glow 3 steps closer to soft glow than Wish Rush.");
    expect(paragraphs(board())).toContain("This era sits closer to tucked in.");
    expect(paragraphs(board())).toContain("This era sits closer to blends in.");
  });

  it("uses the first metric to break strongest-shift ties and uses singular step wording", () => {
    selectCurrent(1);
    selectComparison(0);
    expectSelections(1, 0);
    expectRows([[5, 4, "+1", "up"], [3, 4, "-1", "down"], [5, 4, "+1", "up"], [2, 2, "0", "even"]]);
    expect(paragraphs(board())).toContain("Festival Pop pushes chorus burst 1 step closer to big beacon than Wish Rush.");
  });

  it("picks a later metric when its shift is larger and refreshes comparison values", () => {
    selectCurrent(2);
    selectComparison(1);
    expectSelections(2, 1);
    expectRows([[4, 5, "-1", "down"], [5, 3, "+2", "up"], [5, 5, "0", "even"], [3, 2, "+1", "up"]]);
    expect(paragraphs(board())).toContain("Marathon Night pushes setlist contrast 2 steps closer to hard pivot than Festival Pop.");
  });

  it.each(eras.map((label, index) => ({ label, index })))(
    "offers an all-zero baseline when both selections are $label",
    ({ label, index }) => {
      selectCurrent(index);
      selectComparison(index);
      expectSelections(index, index);
      const badges = elements(board()).filter((element) => element.props["data-direction"] !== undefined);
      expect(badges).toHaveLength(4);
      expect(badges.every((badge) => text(badge) === "0" && badge.props["data-direction"] === "even")).toBe(true);
      expect(paragraphs(board())).toContain(`You are comparing ${label} with itself, so this board becomes a clean baseline for its own live balance.`);
      expect(paragraphs(board()).filter((value) => value === "This part of the live feel lands almost the same in both eras.")).toHaveLength(4);
    },
  );

  it("preserves the comparison while timeline stops and snapshot tabs update the same current era", () => {
    selectComparison(1);
    const timeline = view().find((element) => element.props["aria-label"] === "Friday I'm in Love live era timeline")!;
    elements(timeline).filter((element) => element.type === "button")[2].props.onClick!();
    expectSelections(2, 1);
    const updatedTimeline = view().find((element) => element.props["aria-label"] === "Friday I'm in Love live era timeline")!;
    expect(elements(updatedTimeline).filter((element) => element.type === "button").map((element) => element.props["aria-pressed"]))
      .toEqual([false, false, true, false]);
    expect(paragraphs(board())).toContain("Marathon Night pushes setlist contrast 2 steps closer to hard pivot than Festival Pop.");

    selectCurrent(0);
    expectSelections(0, 1);
    expectRows([[4, 5, "-1", "down"], [4, 3, "+1", "up"], [4, 5, "-1", "down"], [2, 2, "0", "even"]]);
    expect(paragraphs(board())).toContain("Wish Rush pushes chorus burst 1 step closer to tucked in than Festival Pop.");
  });
});
