import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

const motion = vi.hoisted(() => ({
  reduced: false as boolean | null,
  opacity: { value: 0.4 },
  scale: { value: 0.85 },
  y: { value: -75 },
  transformIndex: 0,
}));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useRef: () => ({ current: null }),
  useState: (initial: unknown) => [initial, vi.fn()],
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag) => tag }),
  AnimatePresence: "div",
  useReducedMotion: () => motion.reduced,
  useScroll: () => ({ scrollYProgress: 0 }),
  useTransform: () => [motion.opacity, motion.scale, motion.y][motion.transformIndex++ % 3],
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

type Props = {
  children?: ReactNode;
  style?: unknown;
  initial?: unknown;
  animate?: unknown;
  transition?: unknown;
};
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}
function hero() {
  const tree = elements(Home());
  const title = tree.find((element) => element.type === "h1")!;
  const subtitle = tree.find((element) => element.type === "p")!;
  const band = tree.find((element) => element.props.children === "The Cure")!;
  // Select the immediate parent, rather than main or the whole hero section.
  const parent = tree.find((element) => Array.isArray(element.props.children) &&
    element.props.children.includes(title))!;
  const floatingLyrics = tree.filter((element) =>
    typeof element.type === "function" && element.type.name === "FloatingLyric",
  );
  return { tree, title, subtitle, band, content: parent, floatingLyrics };
}

beforeEach(() => {
  motion.reduced = false;
  motion.transformIndex = 0;
});

describe("hero motion preference", () => {
  it("keeps the hero readable and still when reduced motion is requested", () => {
    motion.reduced = true;
    const view = hero();
    expect(view.content.props.style).toEqual({ opacity: 1, scale: 1, y: 0 });
    for (const element of [view.title, view.subtitle, view.band]) {
      expect(element.props.initial).toBe(false);
      expect(element.props.transition).toEqual({ duration: 0 });
    }
    expect(view.title.props.animate).toEqual({ scale: 1 });
    expect(view.subtitle.props.animate).toEqual({ opacity: 1, y: 0 });
    expect(view.band.props.animate).toEqual({ opacity: 1 });
    expect(view.floatingLyrics).toHaveLength(0);
    expect(view.title.props.children).toBe("FRIDAY I'm in LOVE");
    for (const name of ["DayProgress", "FridayCountdown", "WeekdayForecastCard", "LateNightReadingModeCard"]) {
      expect(view.tree.some((element) => typeof element.type === "function" && element.type.name === name)).toBe(true);
    }
  });

  it.each([false, null])("retains the collage animations when preference is %s", (preference) => {
    motion.reduced = preference;
    const view = hero();
    expect(view.content.props.style).toEqual({ opacity: motion.opacity, scale: motion.scale, y: motion.y });
    expect(view.title.props.initial).toEqual({ scale: 0 });
    expect(view.title.props.transition).toEqual({ type: "spring", duration: 1 });
    expect(view.subtitle.props.initial).toEqual({ opacity: 0, y: 30 });
    expect(view.band.props.initial).toEqual({ opacity: 0 });
    expect(view.floatingLyrics.length).toBeGreaterThan(0);
  });

  it("responds to preference changes without removing hero controls", () => {
    const original = hero();
    motion.reduced = true;
    expect(hero().content.props.style).toEqual({ opacity: 1, scale: 1, y: 0 });
    expect(hero().floatingLyrics).toHaveLength(0);
    motion.reduced = false;
    const restored = hero();
    expect(restored.content.props.style).toEqual(original.content.props.style);
    expect(restored.floatingLyrics).toHaveLength(original.floatingLyrics.length);
  });
});
