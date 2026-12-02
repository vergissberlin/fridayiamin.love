import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

// Drive the real section handlers with retained state across explicit renders.
// Clipboard promises are controlled here; no browser permissions are simulated.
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
  "aria-live"?: string;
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

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const writeText = vi.fn<(value: string) => Promise<void>>();
let render: () => ReactNode;
const view = () => { hooks.cursor = 0; return elements(render()); };
const isCopyButton = (element: ReactElement<ElementProps>) =>
  element.type === "button" && element.props.children === "Copy postcard text";
const preview = () => elements(view().find((element) =>
  element.type === "aside" && elements(element).some(isCopyButton),
)!);
const status = () => preview().find((element) => element.type === "p" &&
  element.props["aria-live"] === "polite")!;
const copy = () => view().find(isCopyButton)!.props.onClick!();
const groups = [
  "Lyric summary languages", "Weekday lyric moments", "Choose a Friday postcard style",
] as const;
const choose = (group: typeof groups[number], index = 1) => {
  const container = view().find((element) => element.props["aria-label"] === group)!;
  elements(container).filter((element) => element.type === "button")[index].props.onClick!();
};
const ready = "Copy this Friday postcard for later.";
const copied = "Friday postcard copied.";
const failed = "Copy did not work here, but the postcard preview is still ready to use.";

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  const section = elements(Home()).find((element) =>
    typeof element.type === "function" && element.type.name === "LyricsMeaningSection",
  )!;
  render = section.type as () => ReactNode;
  hooks.values = [];
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => vi.unstubAllGlobals());

describe("Friday postcard clipboard behavior", () => {
  it.each(["Text a friend", "Post caption", "Friday invite"])(
    "copies the selected language, moment, and route in the %s format",
    async (style) => {
      choose(groups[0]);
      choose(groups[1]);
      choose(groups[2], ["Text a friend", "Post caption", "Friday invite"].indexOf(style));
      const nodes = preview();
      const route = nodes.find((element) => element.type === "a")!;
      const words = nodes.filter((element) => element.type === "li").map(text);
      const title = nodes.find((element) => element.type === "h4")!;

      await copy();

      expect(writeText).toHaveBeenCalledOnce();
      const payload = writeText.mock.calls[0][0];
      expect(payload.split("\n")[0]).toBe(`Friday Postcard | Español | ${style}`);
      expect(payload).toContain("Tuesday");
      expect(payload).not.toContain("Monday");
      for (const word of words) expect(payload).toContain(word);
      expect(payload).toContain(text(route));
      if (style === "Friday invite") expect(payload).toContain(route.props.href);
      if (style === "Text a friend") expect(payload).toContain(text(title));
      expect(status().props.children).toBe(copied);
      expect(status().props["aria-live"]).toBe("polite");
    },
  );

  it("waits for clipboard completion before reporting success", async () => {
    const clipboard = deferred();
    writeText.mockReturnValueOnce(clipboard.promise);
    expect(status().props.children).toBe(ready);
    const pending = copy();
    expect(writeText).toHaveBeenCalledOnce();
    expect(status().props.children).toBe(ready);
    clipboard.resolve();
    await pending;
    expect(status().props.children).toBe(copied);
  });

  it.each(["unavailable", "denied"])("keeps the preview usable when clipboard is %s and allows retry", async (failure) => {
    const originalPreview = text(preview().find((element) => element.type === "h4"));
    const originalRoute = preview().find((element) => element.type === "a")!.props.href;
    if (failure === "unavailable") vi.stubGlobal("navigator", {});
    else writeText.mockRejectedValueOnce(new Error("Permission denied"));

    await copy();
    expect(status().props.children).toBe(failed);
    expect(text(preview().find((element) => element.type === "h4"))).toBe(originalPreview);
    expect(preview().find((element) => element.type === "a")!.props.href).toBe(originalRoute);

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await copy();
    expect(status().props.children).toBe(copied);
  });

  describe.each(groups)("after changing %s", (group) => {
    it.each([false, true])("replaces previous feedback and copies the updated postcard (failure: %s)", async (failure) => {
      if (failure) writeText.mockRejectedValueOnce(new Error("Permission denied"));
      await copy();
      expect(status().props.children).toBe(failure ? failed : copied);
      const previousPayload = writeText.mock.calls[0][0];

      choose(group);
      expect(status().props.children).toBe(ready);
      await copy();
      expect(writeText.mock.calls[1][0]).not.toBe(previousPayload);
      expect(status().props.children).toBe(copied);
    });

    it.each([false, true])("does not apply a pending result to a different postcard (failure: %s)", async (failure) => {
      const clipboard = deferred();
      writeText.mockReturnValueOnce(clipboard.promise);
      const pending = copy();
      const previousPayload = writeText.mock.calls[0][0];
      choose(group);

      if (failure) clipboard.reject(new Error("Permission denied"));
      else clipboard.resolve();
      await pending;
      expect(status().props.children).toBe(ready);

      await copy();
      expect(writeText.mock.calls[1][0]).not.toBe(previousPayload);
      expect(status().props.children).toBe(copied);
    });
  });
});
