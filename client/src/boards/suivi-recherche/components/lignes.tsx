import { Fragment } from "react";
import type { ReactNode } from "react";

type LignesProps = {
  // Une idée par ligne ; une ligne vide (condition non remplie : false, "") est omise
  lignes: ReactNode[];
};

// Commentaire d'un graphique (`comment` de ChartWrapper) en plusieurs lignes plutôt qu'en un seul bloc.
// Simples retours à la ligne : la première ligne reste à côté du libellé « Commentaire : ».
export default function Lignes({ lignes }: LignesProps) {
  return (
    <>
      {lignes.filter(Boolean).map((ligne, index) => (
        <Fragment key={index}>
          {index > 0 && <br />}
          {ligne}
        </Fragment>
      ))}
    </>
  );
}
