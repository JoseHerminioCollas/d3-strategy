// src/charts/core/tooltip.ts
// A tooltip for any chart: the hover text a chart already gives its marks
// (an SVG <title> in each mark), shown in a box inside the chart's root.
// D3 and the DOM, no framework.
import * as d3 from "d3";

/** How far the box sits from the pointer, in px. */
const offset = 12;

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

/**
 * Shows each mark's hover text in a box inside `root`, a chart's root
 * `<div>`, beside the pointer, at once and styled by CSS
 * (`.chart-tooltip`), in place of the browser's own box: while the box
 * shows, the mark's <title> is emptied, and its text put back when the box
 * goes.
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

  function hide() {
    // Unless the chart has written new text there meanwhile.
    if (current && !current.title.textContent) current.title.textContent = text;
    current = null;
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

  function onOver(event: MouseEvent) {
    const mark = markOf(event.target, root);
    if (!mark) return hide();
    show(mark);
    onMove(event);
  }

  function onMove(event: MouseEvent) {
    if (!current) return;
    const r = root.getBoundingClientRect();
    moveTo(event.clientX - r.left, event.clientY - r.top);
  }

  function onOut(event: MouseEvent) {
    if (!root.contains(event.relatedTarget as Node | null)) hide();
  }

  root.addEventListener("mouseover", onOver);
  root.addEventListener("mousemove", onMove);
  root.addEventListener("mouseout", onOut);

  return () => {
    hide();
    root.removeEventListener("mouseover", onOver);
    root.removeEventListener("mousemove", onMove);
    root.removeEventListener("mouseout", onOut);
    box.remove();
  };
}
