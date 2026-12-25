type FooterProps = {
  author: { name: string; url: string };
  year: number;
  repo: { label: string; url: string };
};

/** The site credit, with links to the author's site and the code. */
const Footer = ({ author, year, repo }: FooterProps) => (
  <footer className="site-footer">
    Designed and developed by{" "}
    <a href={author.url} target="_blank" rel="noopener">
      {author.name}
    </a>{" "}
    {year}
    {" · "}
    <a href={repo.url}>{repo.label}</a>
  </footer>
);

export default Footer;
