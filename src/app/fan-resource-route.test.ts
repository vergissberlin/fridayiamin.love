import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Exercise real section handlers with retained hook state and explicit renders.
// These tests do not simulate browser events or clipboard permissions.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => { hooks.values[index] = value; }];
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
  href?: string;
  onClick?: () => Promise<void> | void;
  "aria-label"?: string;
  "aria-pressed"?: boolean;
  "aria-live"?: string;
};

function elements(node: ReactNode): ReactElement<ElementProps>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<ElementProps>(node)) return [];
  return [node, ...elements(node.props.children)];
}

const writeText = vi.fn<(text: string) => Promise<void>>();
let render: () => ReactNode;
const view = () => { hooks.cursor = 0; return elements(render()); };
const button = (label: string) => view().find((element) =>
  element.type === "button" && element.props.children === label,
)!;
const choose = (group: number, index: number) => {
  const fieldset = view().filter((element) => element.type === "fieldset")[group];
  elements(fieldset).filter((element) => element.type === "button")[index].props.onClick!();
};
const stops = () => elements(view().find((element) => element.type === "ol"))
  .filter((element) => element.type === "a");
const status = () => view().find((element) =>
  element.type === "p" && element.props["aria-live"] === "polite",
)!.props.children;
const copy = () => button("Copy route card").props.onClick!();

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "FanResourcesSection",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => vi.unstubAllGlobals());

describe("Friday Field Guide route planner", () => {
  it("starts with a three-stop official route and all six resources visible", () => {
    expect(stops()).toHaveLength(3);
    expect(stops()[0].props.children).toBe("Official release page");
    expect(elements(view().find((element) => element.type === "ul"))
      .filter((element) => element.type === "a")).toHaveLength(6);
  });

  it.each([0, 1, 2, 3, 4])("builds distinct, correctly sized routes led by lane %i", async (lane) => {
    choose(1, lane);
    const lead = ["Official release page", "Tim Pope video on YouTube", "Official shows",
      "Discogs master release", "Official Charts snapshot"][lane];
    for (const [time, count] of [2, 3, 4].entries()) {
      choose(0, time);
      const route = stops();
      expect(route).toHaveLength(count);
      expect(route[0].props.children).toBe(lead);
      expect(new Set(route.map((stop) => stop.props.href)).size).toBe(count);
      await copy();
      const copied = writeText.mock.calls.at(-1)![0];
      // The portable card must contain exactly the displayed destinations in order.
      expect(copied.split("\n").filter((line) => /^\d{2}\. /.test(line))).toEqual(
        route.map((stop, index) =>
          `${String(index + 1).padStart(2, "0")}. ${stop.props.children} - ${stop.props.href}`),
      );
    }
  });

  it("syncs the live lane to both live resources and can restore all stops", () => {
    choose(1, 2);
    button("Show this lane below").props.onClick!();
    const resourceLinks = () => elements(view().find((element) => element.type === "ul"))
      .filter((element) => element.type === "a");
    expect(resourceLinks().map((link) => link.props.href)).toEqual([
      "https://www.thecure.com/shows/",
      "https://www.setlist.fm/stats/songs/the-cure-6bd6b266.html?songid=13d6b9a5",
    ]);
    expect(button("Live").props["aria-pressed"]).toBe(true);
    button("All stops").props.onClick!();
    expect(resourceLinks()).toHaveLength(6);
    expect(button("All stops").props["aria-pressed"]).toBe(true);
    expect(button("Live").props["aria-pressed"]).toBe(false);
  });

  it.each([0, 1])("resets copy feedback after choice group %i changes", async (group) => {
    await copy();
    expect(status()).toBe("Pocket route copied.");
    choose(group, group === 0 ? 0 : 1);
    expect(status()).toBe("Copy this route card for later.");
    await copy();
    expect(writeText.mock.calls[1][0]).not.toBe(writeText.mock.calls[0][0]);
    expect(status()).toBe("Pocket route copied.");
  });

  it.each([false, true])("does not apply a pending copy result to a changed route (failure: %s)", async (fail) => {
    let finish!: () => void;
    writeText.mockImplementationOnce(() => new Promise<void>((resolve, reject) => {
      finish = () => fail ? reject(new Error("Permission denied")) : resolve();
    }));
    const pending = copy();
    choose(1, 2);
    finish();
    await pending;
    expect(status()).toBe("Copy this route card for later.");
  });

  it.each(["rejected", "unavailable"])("keeps the route usable when clipboard is %s and allows retry", async (failure) => {
    const destinations = stops().map((stop) => stop.props.href);
    if (failure === "unavailable") vi.stubGlobal("navigator", {});
    else writeText.mockRejectedValueOnce(new Error("Permission denied"));
    await copy();
    expect(status()).toBe("Copy did not work here, but the route card below stays visible for manual use.");
    expect(stops().map((stop) => stop.props.href)).toEqual(destinations);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await copy();
    expect(status()).toBe("Pocket route copied.");
  });
});
