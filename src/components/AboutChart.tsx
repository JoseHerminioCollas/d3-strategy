import { type RefObject, useEffect } from "react";
import { useEscape } from "@hooks/useEscape";
import CloseLink, { type CloseLinkProps } from "./CloseLink";

type AboutChartProps = {
  /** Its name, for screen readers. */
  label: string;
  /** The button that opens it, which gets the focus back. */
  opener: RefObject<HTMLElement | null>;
  /** How to read the chart. */
  about: string;
  /** The D3 functions it uses, and where each is documented. */
  uses: { name: string; url: string }[];
  /** A page that explains this type of chart. */
  readMore?: { title: string; site: string; url: string };
  /** Its names and values, with those it has no room to write. */
  values: string[];
  text: { uses: string; readMore: string; at: string; values: string };
  close: CloseLinkProps;
};

/**
 * How to read the chart, what it is drawn with, and what is in it. It takes
 * the chart's room, between the title and the controls, and scrolls in it.
 */
const AboutChart = ({
  label,
  opener,
  about,
  uses,
  readMore,
  values,
  text,
  close,
}: AboutChartProps) => {
  useEscape(close.url);
  // Closed from inside, by its × say, it would leave the focus nowhere.
  useEffect(() => {
    const button = opener.current;
    return () => {
      if (document.activeElement === document.body)
        button?.focus({ preventScroll: true });
    };
  }, [opener]);
  return (
    <div className="chart-about">
      <div className="chart-about-panel">
        {/* A Tab stop of its own, so the arrow keys can scroll it. */}
        <section aria-label={label} tabIndex={0}>
          <p>{about}</p>
          <p>
            {text.uses}{" "}
            {uses.map(({ name, url }, i) => (
              <span key={name}>
                {i > 0 && ", "}
                <a href={url} target="_blank" rel="noopener">
                  {name}
                </a>
              </span>
            ))}
          </p>
          {readMore && (
            <p>
              {text.readMore} {readMore.title} {text.at}{" "}
              <a href={readMore.url} target="_blank" rel="noopener">
                {readMore.site}
              </a>
            </p>
          )}
          <h3>{text.values}</h3>
          <ul className="chart-values">
            {values.map((value, i) => (
              <li key={i}>{value}</li>
            ))}
          </ul>
        </section>
        <CloseLink {...close} />
      </div>
    </div>
  );
};

export default AboutChart;
