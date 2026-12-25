type HeaderProps = {
  title: string;
  /** The word between the title and the author, such as "by". */
  by: string;
  author: { name: string; url: string };
  logo: string;
  /** The link to the About page: a symbol, named by its label. */
  about: { label: string; symbol: string; url: string };
};

/** The site's name and author, and the link to the About page. */
const Header = ({ title, by, author, logo, about }: HeaderProps) => (
  <header className="site-header">
    <h1>
      <img className="logo" src={logo} alt="" />
      <span>
        {title}{" "}
        <span className="byline">
          {by}{" "}
          <a href={author.url} target="_blank" rel="noopener">
            {author.name}
          </a>
        </span>
      </span>
    </h1>
    <a
      className="round-link"
      href={about.url}
      aria-label={about.label}
      title={about.label}
    >
      {about.symbol}
    </a>
  </header>
);

export default Header;
