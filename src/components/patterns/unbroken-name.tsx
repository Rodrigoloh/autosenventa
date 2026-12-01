import { Fragment } from "react";

/** Evita que modelos como «MX-5» se partan en el guion. */
export function UnbrokenName({ children }: { children: string }) {
  return children.split(" ").map((word, index) => (
    <Fragment key={index}>
      {index ? " " : null}
      {word.includes("-") && word.length <= 8 ? <span className="whitespace-nowrap">{word}</span> : word}
    </Fragment>
  ));
}
