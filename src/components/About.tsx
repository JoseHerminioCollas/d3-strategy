import type { Source } from "../data/sources";

/** A source, with the names of the data sets that come from it. */
export type Credit = Source & { datasets: string[] };

type AboutProps = {
  title: string;
  intro: string;
  creditsTitle: string;
  licenseLabel: string;
  back: { label: string; url: string };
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
  back,
  credits,
  others,
}: AboutProps) => (
  <main className="about">
    <a href={back.url}>{back.label}</a>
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

export default About;
