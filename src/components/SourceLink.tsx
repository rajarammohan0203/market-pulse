import { ReactNode } from "react";

/** Name of a data source. Opens its website in a new tab. */
export const SourceLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-2 hover:text-primary">{children}</a>
);
