import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import { useReducedMotion } from "@hooks/useReducedMotion";

/** A stand-in for the system setting, which a test can change. */
function stubSetting(reduce: boolean) {
  const listeners = new Set<() => void>();
  const list = {
    get matches() {
      return reduce;
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal("matchMedia", (query: string) => {
    // The app asks for the window's width too, which is not a phone's here.
    if (query !== "(prefers-reduced-motion: reduce)") return { matches: false };
    return list;
  });
  return (next: boolean) => {
    reduce = next;
    act(() => listeners.forEach((l) => l()));
  };
}
afterEach(() => vi.unstubAllGlobals());

function Shown() {
  return <p>{useReducedMotion() ? "reduce" : "move"}</p>;
}

test("reads the system setting, and follows it as it changes", () => {
  const change = stubSetting(false);
  render(<Shown />);
  expect(screen.getByText("move")).toBeInTheDocument();
  change(true);
  expect(screen.getByText("reduce")).toBeInTheDocument();
});

test("is false where the setting can't be read", () => {
  vi.stubGlobal("matchMedia", undefined);
  render(<Shown />);
  expect(screen.getByText("move")).toBeInTheDocument();
});

/** Whether any element of the chart has a D3 transition pending. */
const moving = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".chart *")).some(
    (e) => "__transition" in e,
  );

const switchData = () => {
  const data = screen.getByRole("combobox", { name: "Data" });
  const blocks = screen.getByRole("option", { name: "Bitcoin blocks per day" });
  fireEvent.change(data, {
    target: { value: (blocks as HTMLOptionElement).value },
  });
};

test("with less motion asked for, the app's charts change at once", () => {
  stubSetting(true);
  const { container } = render(<App />);
  switchData();
  expect(moving(container)).toBe(false);
});

test("otherwise the same change is animated", () => {
  stubSetting(false);
  const { container } = render(<App />);
  switchData();
  expect(moving(container)).toBe(true);
});
