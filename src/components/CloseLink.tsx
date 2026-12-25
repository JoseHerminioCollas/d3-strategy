export type CloseLinkProps = { label: string; symbol: string; url: string };

/** An × that goes back to the charts. */
const CloseLink = ({ label, symbol, url }: CloseLinkProps) => (
  <a className="round-link close" href={url} aria-label={label} title={label}>
    <span className="close-symbol">{symbol}</span>
  </a>
);

export default CloseLink;
