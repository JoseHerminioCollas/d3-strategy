// src/charts/core/tooltip.ts
// A tooltip for any chart: the hover text a chart already gives its marks
// (an SVG <title> in each mark), shown in a box inside the chart's root.
// D3 and the DOM, no framework.
import * as d3 from "d3";

/** How far the box sits from the pointer, in px. */
const offset = 12;

/** How near a small dot the pointer has to be to find it, in px. */
const reach = 16;

/** Dots up to this radius, in px on the screen, are small. */
const smallRadius = 8;

/**
 * Every mark's hover text in `root`, in drawing order, hidden marks
 * included. A mark whose text leaves out the
 * name written on it gets it in front. Names with hover text of their own
 * (nameLabels.ts) repeat their marks, so they are left out.
 */
export const hoverTexts = (root: Element): string[] =>
  Array.from(root.querySelectorAll("svg title"), (title) => {
    const mark = title.parentElement!;
    const text = title.textContent;
    if (!text || mark.classList.contains("name-label")) return "";
    const name = Array.from(mark.children).find(
      (c) => c.tagName.toLowerCase() === "text",
    )?.textContent;
    return name && !text.includes(name) ? `${name}: ${text}` : text;
  }).filter(Boolean);

/** A mark: an SVG element with hover text, its <title> child. */
type Mark = { el: SVGElement; title: SVGTitleElement };

const markOf = (target: EventTarget | null, root: HTMLElement): Mark | null => {
  let el = target instanceof Element ? target : null;
  while (el && el !== root) {
    const title = Array.from(el.children).find(
      (c): c is SVGTitleElement => c.tagName.toLowerCase() === "title",
    );
    if (title && el instanceof SVGElement) return { el, title };
    el = el.parentElement;
  }
  return null;
};

/** Whether a mark is only a line, such as a series between its dots. */
const isLine = ({ el }: Mark) =>
  el.tagName.toLowerCase() === "path" && getComputedStyle(el).fill === "none";

/** Whether an element is a small dot, as drawn on the screen. */
function isSmallDot(el: Element) {
  if (el.tagName.toLowerCase() !== "circle") return false;
  const { width } = el.getBoundingClientRect();
  return width > 0 && width / 2 <= smallRadius;
}

/** The small dot with hover text nearest to (x, y) on the screen, if near. */
function dotNear(root: HTMLElement, x: number, y: number) {
  let nearest: SVGCircleElement | null = null;
  let least = reach;
  for (const circle of root.querySelectorAll("circle")) {
    if (!isSmallDot(circle)) continue;
    const { left, top, width, height } = circle.getBoundingClientRect();
    const away = Math.hypot(left + width / 2 - x, top + height / 2 - y);
    // The dot's text is its own or its group's.
    if (away <= least) {
      const mark = markOf(circle, root);
      if (mark && (circle === mark.el || circle.parentNode === mark.el)) {
        nearest = circle;
        least = away;
      }
    }
  }
  return nearest;
}

/**
 * Shows each mark's hover text in a box inside `root`, a chart's root
 * `<div>`, beside the pointer, at once and styled by CSS
 * (`.chart-tooltip`), in place of the browser's own box: while the box
 * shows, the mark's <title> is emptied, and its text put back when the box
 * goes.
 *
 * A small dot is hard to hit, so the nearest one within reach answers when
 * the pointer is on no mark, or only on a line. While a dot answers it has
 * the class `pointed`, for CSS to show which it is.
 *
 * Works on whatever marks the chart has drawn at the time, so it needs
 * nothing from the chart. Returns a function that takes it all away.
 */
export function attachTooltip(root: HTMLElement): () => void {
  const box = d3
    .select(root)
    .append("div")
    .attr("class", "chart-tooltip")
    .property("hidden", true)
    .node()!;

  let current: Mark | null = null;
  let text = "";
  let pointed: Element | null = null;

  function point(dot: Element | null) {
    if (dot === pointed) return;
    pointed?.classList.remove("pointed");
    dot?.classList.add("pointed");
    pointed = dot;
  }

  function hide() {
    // Unless the chart has written new text there meanwhile.
    if (current && !current.title.textContent) current.title.textContent = text;
    current = null;
    point(null);
    box.hidden = true;
  }

  function show(mark: Mark) {
    if (current?.el !== mark.el) {
      hide();
      current = mark;
      text = mark.title.textContent ?? "";
      mark.title.textContent = "";
    }
    box.textContent = text;
    box.hidden = !text;
  }

  /** Puts the box beside (x, y) in the root, kept inside it. */
  function moveTo(x: number, y: number) {
    const width = root.clientWidth;
    const height = root.clientHeight;
    const left = Math.max(0, Math.min(x + offset, width - box.offsetWidth));
    const top =
      y + offset + box.offsetHeight > height
        ? Math.max(0, y - offset - box.offsetHeight)
        : y + offset;
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  function onMove(event: MouseEvent) {
    const under = markOf(event.target, root);
    const dot =
      !under || isLine(under)
        ? dotNear(root, event.clientX, event.clientY)
        : null;
    const mark = dot ? markOf(dot, root) : under;
    if (!mark) return hide();
    show(mark);
    point(dot ?? (isSmallDot(mark.el) ? mark.el : null));
    const r = root.getBoundingClientRect();
    moveTo(event.clientX - r.left, event.clientY - r.top);
  }

  function onOut(event: MouseEvent) {
    if (!root.contains(event.relatedTarget as Node | null)) hide();
  }

  root.addEventListener("mouseover", onMove);
  root.addEventListener("mousemove", onMove);
  root.addEventListener("mouseout", onOut);

  return () => {
    hide();
    root.removeEventListener("mouseover", onMove);
    root.removeEventListener("mousemove", onMove);
    root.removeEventListener("mouseout", onOut);
    box.remove();
  };
}
