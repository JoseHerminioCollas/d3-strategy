import { useEffect } from "react";
import type { Source } from "../data/sources";

/** A source, with the names of the data sets that come from it. */
export type Credit = Source & { datasets: string[] };

type AboutProps = {
  title: string;
  intro: string;
  creditsTitle: string;
  licenseLabel: string;
  close: { label: string; symbol: string; url: string };
  credits: Credit[];
  /** Other work the demo draws with, such as its world map. */
  others: Source[];
};

const SourceName = ({ name, url }: Source) =>
  url ? <a href={url}>{name}</a> : <>{name}</>;

/** What the demo is, and where each of its data sets comes from. */
const About = ({
  title,
  intro,
  creditsTitle,
  licenseLabel,
  close,
  credits,
  others,
}: AboutProps) => {
  // Escape closes it, as the × does.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.location.hash = close.url;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close.url]);

  return (
    <main className="about">
      <a
        className="round-link close"
        href={close.url}
        aria-label={close.label}
        title={close.label}
      >
        {close.symbol}
      </a>
      <h2>{title}</h2>
      <p>{intro}</p>
      <h2>{creditsTitle}</h2>
      {[...credits, ...others.map((o) => ({ ...o, datasets: [] }))].map((c) => (
        <section key={c.name}>
          <h3>
            <SourceName {...c} />
          </h3>
          <p>
            {c.note}
            {c.license && (
              <>
                {" "}
                {licenseLabel} <a href={c.license.url}>{c.license.name}</a>.
              </>
            )}
          </p>
          {c.datasets.length > 0 && (
            <ul>
              {c.datasets.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </main>
  );
};

export default About;
