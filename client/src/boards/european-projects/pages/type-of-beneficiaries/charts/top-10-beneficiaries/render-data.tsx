import { getI18nLabel as getI18nLabelFromUtils } from "../../../../../../utils";
import i18n from "./i18n.json";
import globalI18n from "../../../../i18n-global.json";

function TableWrapper({ children }) {
  return (
    <div className="fr-table--sm fr-table fr-table--bordered">
      <div className="fr-table__wrapper">
        <div className="fr-table__container">
          <div className="fr-table__content">
            <table id="table-bordered">{children}</table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RenderData(data, currentLang = "fr") {
  function getI18nLabel(key) {
    return i18n[key]?.[currentLang] || getI18nLabelFromUtils(globalI18n, key, currentLang);
  }

  // Vérifier que nous avons des données
  if (!data || !data.data || !Array.isArray(data.data)) {
    return null;
  }

  // Créer un tableau des données combinées à partir des données MongoDB
  const tableData = data.data.map((country) => {
    // Récupérer les montants par type d'entité depuis la structure MongoDB
    const getAmountByType = (typeCode) => {
      const typeData = country.types.find((type) => type.cordis_type_entity_code === typeCode);
      return typeData ? typeData.total_fund_eur : 0;
    };

    const REC = getAmountByType("REC");
    const HES = getAmountByType("HES");
    const PUB = getAmountByType("PUB");
    const PRC = getAmountByType("PRC");
    const OTH = getAmountByType("OTH");

    return {
      country_code: country.country_code,
      country_name: country[`country_name_${currentLang}`] || country.country_name_fr,
      REC,
      HES,
      PUB,
      PRC,
      OTH,
      total: country.total_fund_eur || REC + HES + PUB + PRC + OTH,
    };
  });

  // Formater les montants en millions d'euros (les données sont déjà en euros, on divise par 1M)
  const formatAmount = (amount) => {
    const amountInMillions = amount / 1000000;
    return new Intl.NumberFormat(currentLang === "fr" ? "fr-FR" : "en-US", {
      style: "decimal",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(amountInMillions);
  };

  // Même ordre que les séries du graphique
  return (
    <TableWrapper>
      <thead>
        <tr>
          <th scope="col">{getI18nLabel("country")}</th>
          <th scope="col">{getI18nLabel("REC")} (M€)</th>
          <th scope="col">{getI18nLabel("HES")} (M€)</th>
          <th scope="col">{getI18nLabel("PUB")} (M€)</th>
          <th scope="col">{getI18nLabel("PRC")} (M€)</th>
          <th scope="col">{getI18nLabel("OTH")} (M€)</th>
          <th scope="col">{getI18nLabel("total")} (M€)</th>
        </tr>
      </thead>
      <tbody>
        {tableData.map((row, index) => (
          <tr key={row.country_code || index}>
            <th scope="row">
              <strong>{row.country_name}</strong>
            </th>
            <td>{formatAmount(row.REC)}</td>
            <td>{formatAmount(row.HES)}</td>
            <td>{formatAmount(row.PUB)}</td>
            <td>{formatAmount(row.PRC)}</td>
            <td>{formatAmount(row.OTH)}</td>
            <td>
              <strong>{formatAmount(row.total)}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </TableWrapper>
  );
}