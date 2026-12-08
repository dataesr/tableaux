import { Button, Col, Container, Modal, ModalContent, Row, Tag, TagGroup, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getNeighbouringCountriesFromIso3 } from "../../../../../../utils";
import { formatNumberLang } from "../../../../../../utils/format";
import i18nGlobal from "../../../../i18n-global.json";
import { getFlagEmoji } from "../../../../utils";
import i18nLocal from "./i18n.json";
import { getCollaborations, getCollaborationsByCountry, getCollaborationsTotal } from "./query";
import { useGetParams } from "./utils";
import { getCssColor } from "../../../../../../utils/colors";

type CollaborationDetail = {
  project_id: string;
  call_year: string;
  action_code: string;
  action_name: string;
  country_code: string;
  country_code_collab: string;
  coord_num: number;
  coord_num_collab: number;
  part_num: number;
  part_num_collab: number;
  fund: number;
  fund_collab: number;
};

export default function CountriesCollaborationsTable() {
  const [searchParams] = useSearchParams();
  const params = useGetParams();
  const navigate = useNavigate();
  const [sortDirection, setSortDirection] = useState("desc");
  const [sortColumn, setSortColumn] = useState("collaborations");
  const [showAll, setShowAll] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedActionType, setSelectedActionType] = useState("all");
  const [displayLimit, setDisplayLimit] = useState(20);

  type YearData = {
    year: string;
    count: number;
  };

  type CollaborationCountry = {
    country_code: string;
    country_name_fr: string;
    country_name_en: string;
    total_collaborations: number;
    total_amount: number;
    by_year: YearData[];
  };

  const [collabCountry, setCollabCountry] = useState<CollaborationCountry | null>(null);
  const currentLang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";
  const country_code = searchParams.get("country_code") || "FRA";

  const configChart = {
    id: "CountriesCollaborationsTable",
    queryId: "CountriesCollaborations",
    title: i18nLocal["table-title"],
    subtitle: "",
    description: null,
    integrationURL: "/european-projects/components/pages/analysis/positioning/charts/top-10-participating-organizations",
  };

  const { data, isLoading } = useQuery({
    queryKey: ["CountriesCollaborationsTable", params],
    queryFn: () => getCollaborations(params),
  });

  // Nombre total de projets en commun : compte distinct des project_id, tous pays partenaires confondus
  const { data: dataTotal } = useQuery({
    queryKey: ["CountriesCollaborationsTotal", params],
    queryFn: () => getCollaborationsTotal(params),
  });

  const { data: collaborationDetails, isLoading: isLoadingDetails } = useQuery<CollaborationDetail[]>({
    queryKey: ["getCollaborationsByCountry", params, collabCountry?.country_code],
    queryFn: () => getCollaborationsByCountry(params, collabCountry?.country_code),
    enabled: !!collabCountry,
  });

  const { data: dataCountries } = useQuery({
    queryKey: ["getNeighbouringCountriesFromIso3", country_code],
    queryFn: () => getNeighbouringCountriesFromIso3(country_code),
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const i18n = { ...i18nGlobal, ...i18nLocal };
  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  // "1 projet" / "12 projets"
  const projectsLabel = (count: number) => `${formatNumberLang(count, currentLang)} ${getI18nLabel(count > 1 ? "projects" : "project")}`;

  // Qui coordonne le projet : le pays, le partenaire ou aucun des deux
  const coordinationLabel = (item) => {
    if (item.coord_num > 0) return getI18nLabel("coord-country");
    if (item.coord_num_collab > 0) return getI18nLabel("coord-partner");
    return "—";
  };

  const sortData = (data) => {
    return [...data].sort((a, b) => {
      if (sortColumn === "country") {
        return sortDirection === "asc"
          ? a[`country_name_${currentLang}`].localeCompare(b[`country_name_${currentLang}`], currentLang)
          : b[`country_name_${currentLang}`].localeCompare(a[`country_name_${currentLang}`], currentLang);
      }
      if (sortColumn === "amount") {
        return sortDirection === "asc" ? (a.total_amount || 0) - (b.total_amount || 0) : (b.total_amount || 0) - (a.total_amount || 0);
      }
      return sortDirection === "asc" ? a.total_collaborations - b.total_collaborations : b.total_collaborations - a.total_collaborations;
    });
  };

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const sortedData = sortData(data);
  const displayedData = showAll ? sortedData : sortedData.slice(0, 10);

  const total_collaborations = formatNumberLang(dataTotal?.total_projects ?? 0, currentLang);

  // Part des projets communs avec le pays partenaire sur le total des projets en collaboration ("12,5 %")
  const formatShare = (count: number) => {
    const total = dataTotal?.total_projects ?? 0;
    if (!total) return "—";
    return (count / total).toLocaleString(currentLang, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  };

  const handleCountryClick = (countryCode) => {
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set("country_code", countryCode);
    navigate(`?${newSearchParams.toString()}`);
  };

  // Fonctions utilitaires pour le traitement des données
  type CollaborationStats = {
    total: number;
    totalBudget: number;
    asCoordinator: number;
  };

  type ProcessedCollaborationDetails = {
    years: string[];
    byYear: Record<string, CollaborationDetail[]>;
    stats: CollaborationStats;
  };

  const processCollaborationDetails = (data: CollaborationDetail[] | undefined): ProcessedCollaborationDetails => {
    if (!data) return { years: [], byYear: {}, stats: { total: 0, totalBudget: 0, asCoordinator: 0 } };

    const byYear = data.reduce((acc, item) => {
      if (!acc[item.call_year]) acc[item.call_year] = [];
      acc[item.call_year].push(item);
      return acc;
    }, {} as Record<string, CollaborationDetail[]>);

    const years = Object.keys(byYear).sort((a, b) => parseInt(b) - parseInt(a));
    const minYear = Math.min(...years.map(Number));
    const maxYear = Math.max(...years.map(Number));
    const yearRanges = [`${minYear}-${maxYear}`, ...years];

    // Une ligne = un couple de participations : on compte les projets distincts
    const stats = {
      total: new Set(data.map((item) => item.project_id)).size,
      totalBudget: data.reduce((sum, item) => sum + (item.fund || 0), 0),
      asCoordinator: new Set(data.filter((item) => item.coord_num > 0).map((item) => item.project_id)).size,
    };

    return { years: yearRanges, byYear, stats };
  };

  // Un projet par ligne (sécurité si un projet revient plusieurs fois)
  const groupByProject = (data: CollaborationDetail[]): CollaborationDetail[] => {
    const projects = new Map<string, CollaborationDetail>();
    data.forEach((item) => {
      if (!projects.has(item.project_id)) projects.set(item.project_id, item);
    });
    return [...projects.values()];
  };

  // Types de projets présents dans le détail, pour le menu du filtre
  const getActionNames = (data: CollaborationDetail[] | undefined) =>
    [...new Set((data ?? []).map((item) => item.action_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, currentLang));

  const filterData = (data: CollaborationDetail[] | undefined, withLimit = true): CollaborationDetail[] => {
    if (!data) return [];
    let filtered = [...data];

    if (selectedYear !== "all") {
      const yearStart = parseInt(selectedYear.split("-")[0]);
      const yearEnd = parseInt(selectedYear.split("-")[1]) || yearStart;
      filtered = filtered.filter((item) => {
        const itemYear = parseInt(item.call_year);
        return itemYear >= yearStart && itemYear <= yearEnd;
      });
    }

    if (selectedActionType !== "all") {
      filtered = filtered.filter((item) => item.action_name === selectedActionType);
    }

    const projects = groupByProject(filtered);
    return withLimit ? projects.slice(0, displayLimit) : projects;
  };

  return (
    <Container fluid className="fr-mt-4w">
      <Row>
        <Title as="h3" look="h6" className="fr-mb-0">
          {configChart.title[currentLang]}
        </Title>
      </Row>
      <Row>
        <Col>
          <div className="fr-table fr-table--sm">
            <div className="fr-table__wrapper">
              <div className="fr-table__container">
                <div className="fr-table__content" style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", tableLayout: "fixed" }}>
                    <colgroup>
                      <col style={{ width: "30%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "30%" }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>
                          <button className="fr-btn fr-btn--tertiary-no-outline" onClick={() => handleSort("country")}>
                            {getI18nLabel("country")} {sortColumn === "country" && (sortDirection === "asc" ? "↑" : "↓")}
                          </button>
                        </th> 
                        <th className="fr-cell--multiline" style={{ textAlign: "right" }}>{getI18nLabel("share-of-total")}</th>
                        <th style={{ textAlign: "right" }}>
                          <button className="fr-btn fr-btn--tertiary-no-outline" onClick={() => handleSort("collaborations")}>
                            {getI18nLabel("collaborations-count")} {sortColumn === "collaborations" && (sortDirection === "asc" ? "↑" : "↓")}
                          </button>
                        </th>
                        <th className="fr-cell--multiline" style={{ textAlign: "right",  paddingRight: "4rem" }}>{getI18nLabel("trend")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedData.map((collab) => {
                        // Préparer les données sparkline pour 2021-2025
                        const years = ["2021", "2022", "2023", "2024", "2025"];
                        const yearCounts = years.map((year) => {
                          const found = collab.by_year?.find((y) => y.year === year);
                          return found?.count || 0;
                        });
                        const maxCount = Math.max(...yearCounts, 1);

                        return (
                          <tr key={collab.country_code}>
                            <td className="fr-py-0">
                              <button className="fr-btn fr-btn--tertiary-no-outline fr-p-0" onClick={() => handleCountryClick(collab.country_code)}>
                                {getFlagEmoji(collab.country_code)}
                                <span className="fr-ml-1w">{collab[`country_name_${currentLang}`]}</span>
                                {
                                  // ajoute un badge si le pays est un pays frontalier
                                  dataCountries && dataCountries.includes(collab.country_code) && (
                                    <span
                                      className="fr-mx-1w"
                                      style={{
                                        backgroundColor: "#000091",
                                        borderRadius: "50%",
                                        display: "inline-block",
                                        height: "5px",
                                        width: "5px",
                                      }}
                                    />
                                  )
                                }
                              </button>
                            </td>
                            <td className="fr-py-0" style={{ textAlign: "right" }}>
                              {formatShare(collab?.total_collaborations ?? 0)}
                            </td>
                            <td className="fr-py-0" style={{ textAlign: "right" }}>
                              {formatNumberLang(collab?.total_collaborations ?? 0, currentLang)}
                              <Button
                                icon="eye-line"
                                className="fr-ml-1w"
                                size="sm"
                                variant="text"
                                onClick={() => {
                                  setCollabCountry(collab);
                                  setIsModalOpen(true);
                                }}
                              />
                            </td>
                            <td className="fr-py-0" style={{ paddingRight: "4rem" }}>
                              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-end", gap: "2px", height: "24px", position: "relative" }}>
                                {yearCounts.map((count, idx) => {
                                  // Dégradé violet de clair à foncé selon l'année
                                  // const purpleGradient = ["#c8b6ff", "#a78bfa", "#8b5cf6", "#7c3aed", "#6d28d9"];
                                  return (
                                    <div
                                      key={years[idx]}
                                      className="sparkline-bar"
                                      data-tooltip={`${years[idx]}: ${projectsLabel(count)}`}
                                      style={{
                                        width: "16px",
                                        height: `${Math.max((count / maxCount) * 24, 2)}px`,
                                        //backgroundColor: count > 0 ? purpleGradient[idx] : "#e0e0e0",
                                        backgroundColor: count > 0 ? getCssColor("collaboration-color") : "#e0e0e0",
                                        borderRadius: "2px",
                                        cursor: "pointer",
                                        position: "relative",
                                      }}
                                    />
                                  );
                                })}
                              </div>
                              <style>{`
                                .sparkline-bar {
                                  position: relative;
                                }
                                .sparkline-bar::after {
                                  background: #333;
                                  border-radius: 4px;
                                  bottom: 100%;
                                  color: white;
                                  content: attr(data-tooltip);
                                  font-size: 12px;
                                  left: 50%;
                                  opacity: 0;
                                  padding: 4px 8px;
                                  pointer-events: none;
                                  position: absolute;
                                  transform: translateX(-50%);
                                  transition: opacity 0.2s;
                                  white-space: nowrap;
                                  z-index: 100;
                                }
                                .sparkline-bar:hover::after {
                                  opacity: 1;
                                }
                              `}</style>
                            </td>
                          </tr>
                        );
                      })}
                      <tr>
                        <td colSpan={4} className="fr-text--sm">
                          {getI18nLabel("total-collaborations")}
                          {total_collaborations}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
          {sortedData.length > 10 && (
            <Button className="fr-mr-1w" onClick={() => setShowAll(!showAll)} size="sm" variant="secondary">
              {showAll ? getI18nLabel("show-less") : getI18nLabel("show-more")}
            </Button>
          )}
          <Button
            onClick={() => {
              const header = "country_code,country_name,total_collaborations,total_amount,2021,2022,2023,2024,2025";
              const rows = data.map((e) => {
                const years = ["2021", "2022", "2023", "2024", "2025"];
                const yearCounts = years.map((year) => {
                  const found = e.by_year?.find((y) => y.year === year);
                  return found?.count || 0;
                });
                return `${e.country_code},${e[`country_name_${currentLang}`]},${e.total_collaborations},${e.total_amount || 0},${yearCounts.join(",")}`;
              });
              const csvContent = "data:text/csv;charset=utf-8," + header + "\n" + rows.join("\n");
              const encodedUri = encodeURI(csvContent);
              const link = document.createElement("a");
              link.setAttribute("href", encodedUri);
              link.setAttribute("download", `countries_collaborations_${country_code}.csv`);
              document.body.appendChild(link); // Required for FF
              link.click(); // This will download the data file
              document.body.removeChild(link); // Clean up
            }}
            size="sm"
            variant="secondary"
          >
            {getI18nLabel("download_data")}
          </Button>
        </Col>
      </Row>
      <Modal isOpen={isModalOpen} hide={() => setIsModalOpen(false)} size="xl">
        <ModalContent>
          {isLoadingDetails ? (
            <p>{getI18nLabel("loading-details")}</p>
          ) : (
            <>
              <div className="fr-grid-row fr-grid-row--gutters">
                <div className="fr-col-12">
                  <h4>{collabCountry && `${getFlagEmoji(collabCountry.country_code)} ${collabCountry[`country_name_${currentLang}`]}`}</h4>
                </div>
              </div>

              {collaborationDetails && (
                <>
                  {/* Statistiques globales */}
                  <div className="fr-grid-row fr-grid-row--gutters fr-mt-2w">
                    <div className="fr-col-12">
                      <TagGroup>
                        <Tag color="green-bourgeon">{projectsLabel(processCollaborationDetails(collaborationDetails).stats.total)}</Tag>
                        <Tag color="yellow-tournesol">
                          {formatNumberLang(processCollaborationDetails(collaborationDetails).stats.asCoordinator, currentLang)} {getI18nLabel("as-coordinator")}
                        </Tag>
                      </TagGroup>
                    </div>
                  </div>

                  {/* Filtres */}
                  <Row gutters className="fr-mt-2w">
                    <Col>
                      <label className="fr-label">{getI18nLabel("years")}</label>
                      <select className="fr-select" onChange={(e) => setSelectedYear(e.target.value)} value={selectedYear}>
                        {processCollaborationDetails(collaborationDetails).years.map((year) => (
                          <option key={year} value={year}>
                            {year.includes("-") ? `${year} (${getI18nLabel("all-years-short")})` : year}
                          </option>
                        ))}
                      </select>
                    </Col>
                    <Col>
                      <label className="fr-label">{getI18nLabel("project-type")}</label>
                      <select className="fr-select" onChange={(e) => setSelectedActionType(e.target.value)} value={selectedActionType}>
                        <option value="all">{getI18nLabel("all-types")}</option>
                        {getActionNames(collaborationDetails).map((actionName) => (
                          <option key={actionName} value={actionName}>
                            {actionName}
                          </option>
                        ))}
                      </select>
                    </Col>
                  </Row>

                  <Row>
                    {/* Récapitulatif en tags */}
                    <Col className="fr-pt-2w" md={7}>
                      <Row>
                        <Col>
                          <TagGroup>
                            <Tag>
                              <span className="fr-icon-calendar-line fr-mr-1w" aria-hidden="true" />
                              {selectedYear === "all" ? getI18nLabel("all-years") : selectedYear.includes("-") ? `${selectedYear} (${getI18nLabel("all-years-short")})` : selectedYear}
                            </Tag>
                            <Tag>
                              <span className="fr-icon-folder-2-line fr-mr-1w" aria-hidden="true" />
                              {projectsLabel(filterData(collaborationDetails, false).length)}
                            </Tag>
                          </TagGroup>
                        </Col>
                      </Row>
                    </Col>

                    {/* Bouton de téléchargement */}
                    <Col className="text-center fr-pt-2w">
                      <Button
                        icon="download-line"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const dataToExport = filterData(collaborationDetails, false);
                          const headers = [
                            getI18nLabel("year"),
                            getI18nLabel("project-id"),
                            getI18nLabel("project-type"),
                            getI18nLabel("participations-country"),
                            getI18nLabel("participations-partner"),
                            getI18nLabel("coordination"),
                          ];
                          const csvContent =
                            "data:text/csv;charset=utf-8," +
                            headers.join(",") +
                            "\n" +
                            dataToExport
                              .map((item) =>
                                [
                                  item.call_year,
                                  item.project_id,
                                  `"${item.action_name ?? ""}"`,
                                  item.part_num ?? 0,
                                  item.part_num_collab ?? 0,
                                  coordinationLabel(item),
                                ].join(","),
                              )
                              .join("\n");
                          const encodedUri = encodeURI(csvContent);
                          const link = document.createElement("a");
                          link.setAttribute("href", encodedUri);
                          link.setAttribute("download", `collaborations_${country_code}_${collabCountry?.country_code}.csv`);
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                        }}
                      >
                        {getI18nLabel("download_data")}
                      </Button>
                    </Col>
                  </Row>

                  {/* Liste des projets */}
                  <div className="fr-table fr-table--sm">
                    <div className="fr-table__wrapper">
                      <div className="fr-table__container">
                        <div className="fr-table__content">
                          <table>
                            <thead>
                              <tr>
                                <th>{getI18nLabel("year")}</th>
                                <th>{getI18nLabel("project-id")}</th>
                                <th>{getI18nLabel("participations-country")}</th>
                                <th>{getI18nLabel("participations-partner")}</th>
                                <th>{getI18nLabel("coordination")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filterData(collaborationDetails).map((item) => (
                                <tr key={item.project_id}>
                                  <td className="fr-py-0">{item.call_year}</td>
                                  <td className="fr-py-0">{item.project_id}</td> {/* TODO: lien vers commission ? */}
                                  <td className="fr-py-0" style={{ textAlign: "center" }}>{formatNumberLang(item.part_num ?? 0, currentLang)}</td>
                                  <td className="fr-py-0" style={{ textAlign: "center" }}>{formatNumberLang(item.part_num_collab ?? 0, currentLang)}</td>
                                  <td className="fr-py-0">{coordinationLabel(item)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>

                  {filterData(collaborationDetails, false).length > displayLimit && (
                    <div className="fr-mt-2w">
                      <Button onClick={() => setDisplayLimit((prev) => prev + 50)} size="sm" variant="secondary">
                        {getI18nLabel("show-more-results")}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </ModalContent>
      </Modal>
    </Container>
  );
}