type FooterProps = {
  author: { name: string; url: string };
  year: number;
  repo: { label: string; url: string };
  about: { label: string; url: string };
};

/** The site credit, with links to the author's site, the code and About. */
const Footer = ({ author, year, repo, about }: FooterProps) => (
  <footer className="site-footer">
    Designed and developed by <a href={author.url}>{author.name}</a> {year}
    {" · "}
    <a href={repo.url}>{repo.label}</a>
    {" · "}
    <a href={about.url}>{about.label}</a>
  </footer>
);

export default Footer;
