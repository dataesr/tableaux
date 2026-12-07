import { useSearchParams } from "react-router-dom";

import EvolutionFundingsCharts from "../../charts/evolution-fundings";
import EvolutionPanelsCharts from "../../charts/evolution-panels";


export default function EvolutionContent() {
  const [searchParams] = useSearchParams();

  // Récupérer les paramètres de filtres depuis l'URL
  const currentLang = searchParams.get("language") || "fr";

  return (
    <div>
      {/* Graphiques d'évolution par type de financement */}
      <div className="fr-my-4w">
        <EvolutionFundingsCharts currentLang={currentLang} />
      </div>

      {/* Graphiques d'évolution par domaine scientifique */}
      <div className="fr-my-4w">
        <EvolutionPanelsCharts currentLang={currentLang} />
      </div>
    </div>
  );
}