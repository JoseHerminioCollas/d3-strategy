import type { ReactNode } from "react";

type RevealProps = {
  open: boolean;
  children: ReactNode;
};

/**
 * Shows or hides its children by sliding their width open or shut, so the
 * controls beside them move smoothly instead of jumping. When shut, the
 * children stay in the page but are hidden from screen readers and cannot
 * take focus.
 */
const Reveal = ({ open, children }: RevealProps) => (
  <div className="reveal" data-open={open} aria-hidden={!open} inert={!open}>
    <div className="reveal-inner">{children}</div>
  </div>
);

export default Reveal;
