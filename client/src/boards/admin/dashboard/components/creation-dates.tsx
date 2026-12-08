import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Badge, BadgeGroup, Button, Text } from "@dataesr/dsfr-plus";

import { deleteVersionsByCreationDate, getCreationDates } from "../utils";
import type { CreationDate } from "../utils";

// Horodatage (ajout de version, athena) : date et heure ; date texte des anciennes versions (AAAA-MM-JJ) : date seule.
function formatCreationDate({ createdAt, date }: CreationDate) {
  if (!date) return String(createdAt);
  if (typeof createdAt === "number") return new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium" });
  return new Date(date).toLocaleDateString("fr-FR", { timeZone: "UTC" });
}

export default function CreationDates({ dashboardId }: { dashboardId: string }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [deletingLabel, setDeletingLabel] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { data, error, isFetching, isLoading } = useQuery({
    queryKey: ["admin-creation-dates", dashboardId],
    queryFn: () => getCreationDates(dashboardId),
    retry: false,
  });

  // Pendant une suppression ou un rechargement, l'usage affiché peut être périmé : on ne propose pas de suppression.
  const isBusy = deletingLabel !== null || isFetching;
  const statusMessage = deletingLabel
    ? `Suppression des versions du ${deletingLabel} en cours…`
    : isLoading
      ? "Chargement des dates de création…"
      : isFetching
        ? "Mise à jour de la liste…"
        : "";

  const deleteCreationDate = async (creationDate: CreationDate) => {
    const label = formatCreationDate(creationDate);
    const versionIds = creationDate.versions.map((version) => version.versionId);
    if (!window.confirm(`Supprimer définitivement de staging les ${versionIds.length} version(s) du ${label} et leurs collections ?\n\n${versionIds.join("\n")}`)) return;
    // La ligne supprimée disparaît avec son bouton : le focus passe au titre de la section plutôt que d'être perdu.
    titleRef.current?.focus();
    setDeletingLabel(label);
    setSuccessMessage(null);
    setErrorMessage(null);
    const result = await deleteVersionsByCreationDate(dashboardId, creationDate.createdAt);
    setDeletingLabel(null);
    if (result.success) setSuccessMessage(result.message);
    else setErrorMessage(result.message);
  };

  return (
    <>
      {/* Balisage de Title as="h2" look="h6", dont les types n'acceptent pas de ref. */}
      <h2 className="fr-h6" ref={titleRef} tabIndex={-1}>
        Versions par date de création
      </h2>
      <Text>
        Les versions publiées ensemble, par exemple par la chaîne athena, ont la même date de création. Supprimer une date supprime de staging toutes les versions de ce tableau créées à cette date, avec leurs collections. Une date dont une version est la
        version courante de staging ou la version en production ne peut pas être supprimée.
      </Text>
      <p className="fr-mb-2w" role="status">
        {statusMessage}
      </p>
      {successMessage && <Alert className="fr-mb-2w" closeMode="controlled" description={successMessage} onClose={() => setSuccessMessage(null)} title="Succès" variant="success" />}
      {errorMessage && <Alert className="fr-mb-2w" closeMode="controlled" description={errorMessage} onClose={() => setErrorMessage(null)} title="Erreur" variant="error" />}
      {error && <Alert description={error.message} title="Erreur" variant="error" />}
      {data?.length === 0 && <p>Aucune version de ce tableau n'a de date de création.</p>}
      {data && data.length > 0 && (
        // Légende masquée à l'écran (le titre de la section la donne déjà), lue par les lecteurs d'écran.
        <div aria-busy={isBusy || undefined} className="fr-table fr-table--sm fr-table--no-caption">
          <div className="fr-table__wrapper">
            <div className="fr-table__container">
              <div className="fr-table__content">
                <table>
                  <caption>Dates de création des versions de staging du tableau {dashboardId}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date de création</th>
                      <th scope="col">Nombre de versions</th>
                      <th scope="col">Versions en service</th>
                      <th scope="col">Suppression</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((creationDate) => {
                      const label = formatCreationDate(creationDate);
                      const stagingCount = creationDate.versions.filter((version) => version.staging).length;
                      const productionCount = creationDate.versions.filter((version) => version.production).length;
                      return (
                        <tr key={String(creationDate.createdAt)}>
                          <th scope="row">
                            <div className="fr-cell__title">{label}</div>
                            {typeof creationDate.createdAt === "number" && <div className="fr-cell__desc">{creationDate.createdAt}</div>}
                          </th>
                          <td>{creationDate.versions.length}</td>
                          <td>
                            {creationDate.inUse ? (
                              <BadgeGroup>
                                {stagingCount > 0 && (
                                  <Badge size="sm" variant="info">
                                    {`${stagingCount} en staging`}
                                  </Badge>
                                )}
                                {productionCount > 0 && (
                                  <Badge size="sm" variant="success">
                                    {`${productionCount} en production`}
                                  </Badge>
                                )}
                              </BadgeGroup>
                            ) : (
                              "Aucune"
                            )}
                          </td>
                          <td>
                            {creationDate.inUse ? (
                              "Impossible tant qu'une version est en service"
                            ) : (
                              <Button color="error" disabled={isBusy} icon="delete-bin-line" onClick={() => deleteCreationDate(creationDate)} size="sm" variant="secondary">
                                Supprimer<span className="fr-sr-only"> les versions du {label}</span>
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
