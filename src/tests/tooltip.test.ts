import { fireEvent } from "@testing-library/react";
import { attachTooltip, hoverTexts } from "@charts/core/tooltip";

/** A chart root with two marks, one inside a group, and a plain line. */
function chart() {
  const root = document.createElement("div");
  root.className = "chart";
  root.innerHTML = `<svg>
    <circle class="a"><title>Apples: 3</title></circle>
    <g class="c"><rect></rect><title>Cherries: 2</title></g>
    <line class="plain"></line>
  </svg>`;
  document.body.append(root);
  const detach = attachTooltip(root);
  const box = root.querySelector<HTMLElement>(".chart-tooltip")!;
  const titleOf = (sel: string) => root.querySelector(`${sel} > title`)!;
  return { root, detach, box, titleOf };
}
afterEach(() => document.body.replaceChildren());

test("shows a mark's hover text in the box, in place of the browser's", () => {
  const { root, box, titleOf } = chart();
  expect(box.hidden).toBe(true);
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  expect(box.hidden).toBe(false);
  expect(box.textContent).toBe("Apples: 3");
  // The <title> is emptied meanwhile, so the browser shows no box of its own.
  expect(titleOf("circle.a").textContent).toBe("");
  // A mark's text is found from any of its parts.
  fireEvent.mouseOver(root.querySelector("g.c rect")!);
  expect(box.textContent).toBe("Cherries: 2");
  expect(titleOf("circle.a").textContent).toBe("Apples: 3");
});

test("hides the box, and puts the text back, over no mark or out of the chart", () => {
  const { root, box, titleOf } = chart();
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  fireEvent.mouseOver(root.querySelector("line.plain")!);
  expect(box.hidden).toBe(true);
  expect(titleOf("circle.a").textContent).toBe("Apples: 3");
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  fireEvent.mouseOut(root.querySelector("circle.a")!, {
    relatedTarget: document.body,
  });
  expect(box.hidden).toBe(true);
});

test("keeps text the chart wrote while the box showed", () => {
  const { root, titleOf } = chart();
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  titleOf("circle.a").textContent = "Apples: 4";
  fireEvent.mouseOver(root.querySelector("line.plain")!);
  expect(titleOf("circle.a").textContent).toBe("Apples: 4");
});

test("detaching takes the box and the listeners away", () => {
  const { root, detach, titleOf } = chart();
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  detach();
  expect(root.querySelector(".chart-tooltip")).toBeNull();
  expect(titleOf("circle.a").textContent).toBe("Apples: 3");
  fireEvent.mouseOver(root.querySelector("circle.a")!);
  expect(titleOf("circle.a").textContent).toBe("Apples: 3");
});

/** Gives an element a place on the screen, which jsdom does not. */
const placeAt = (el: Element, x: number, y: number, r: number) => {
  el.getBoundingClientRect = () =>
    ({ left: x - r, top: y - r, width: 2 * r, height: 2 * r }) as DOMRect;
};

test("the nearest small dot answers a pointer beside it, and is marked", () => {
  const { root, box } = chart();
  const dot = root.querySelector("circle.a")!;
  const plain = root.querySelector("line.plain")!;
  placeAt(dot, 100, 100, 3);
  fireEvent.mouseMove(plain, { clientX: 109, clientY: 100 });
  expect(box.textContent).toBe("Apples: 3");
  expect(dot).toHaveClass("pointed");
  // Another mark under the pointer comes first.
  fireEvent.mouseMove(root.querySelector("g.c rect")!, {
    clientX: 109,
    clientY: 100,
  });
  expect(box.textContent).toBe("Cherries: 2");
  expect(dot).not.toHaveClass("pointed");
  // Too far away.
  fireEvent.mouseMove(plain, { clientX: 130, clientY: 100 });
  expect(box.hidden).toBe(true);
  // A large circle answers only when the pointer is on it.
  placeAt(dot, 100, 100, 12);
  fireEvent.mouseMove(plain, { clientX: 113, clientY: 100 });
  expect(box.hidden).toBe(true);
});

test("hoverTexts lists every mark's text", () => {
  expect(hoverTexts(chart().root)).toEqual(["Apples: 3", "Cherries: 2"]);
});

test("hoverTexts adds a mark's name if its text lacks it, and skips names", () => {
  const root = document.createElement("div");
  root.innerHTML = `<svg>
    <g><title>Lists of things</title><text>array</text></g>
    <g class="name-label"><title>array</title><text>array</text></g>
  </svg>`;
  expect(hoverTexts(root)).toEqual(["array: Lists of things"]);
});
