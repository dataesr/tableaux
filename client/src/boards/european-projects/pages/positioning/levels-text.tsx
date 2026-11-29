// Textes liés au niveau sélectionné (pilier, programme, thématique, destination)
// Communs aux graphs de positioning (top-10, intro, financements…)
// client/src/boards/european-projects/pages/positioning/levels-text.tsx

import { getLevelVars, LEVELS, type Lang, type Level, type LevelName } from "../../utils/levelsGet";

// Libellé exploitable (non vide, différent de "unknown")
const isValidName = (v) => typeof v === "string" && v.trim() !== "" && v.trim().toLowerCase() !== "unknown";

// Niveau sélectionné renvoyé par l'API (champ "level" des routes positioning) :
// { type: "pillar" | "program" | "topic" | "destination", items: [{ code, name_fr, name_en }] } ou null
export function getLevelFromResponse(data): { level: Level | null; name: LevelName | null; count: number } {
  const type = data?.level?.type;
  if (!type || !LEVELS[type]) return { level: null, name: null, count: 1 };

  const items = data.level.items ?? [];
  const first = items[0];
  const name = first
    ? {
        fr: [first.name_fr, first.name_en].find(isValidName) ?? first.code,
        en: [first.name_en, first.name_fr].find(isValidName) ?? first.code,
      }
    : null;

  return { level: type, name, count: Math.max(items.length, 1) };
}

const NO_LEVEL: Record<Lang, string> = { fr: "par Horizon Europe", en: "under Horizon Europe" };
const IN: Record<Lang, string> = { fr: "dans", en: "in" };

// {levelText} : fragment précis, en milieu de phrase
// - aucun niveau      : "par Horizon Europe"
// - 1 élément         : "dans le pilier Excellence scientifique"
// - plusieurs éléments : "dans les thématiques sélectionnées"
export function getLevelText({
  level,
  lang,
  name,
  count = 1,
}: {
  level: Level | null;
  lang: Lang;
  name: LevelName | null;
  count?: number;
}): string {
  if (!level) return NO_LEVEL[lang];
  const vars = getLevelVars(level, name?.[lang] ?? "", lang, count);
  if (count > 1) return `${IN[lang]} ${vars.selected}`;
  return vars.inLevel;
}

const ALL_LEVELS: Record<Lang, string> = { fr: "pour l'ensemble d'Horizon Europe", en: "for Horizon Europe as a whole" };
const FOR: Record<Lang, string> = { fr: "pour", en: "for" };

// {selectedText} : fragment général, pour les commentaires
// - aucun niveau : "pour l'ensemble d'Horizon Europe"
// - sinon        : "pour le pilier sélectionné" / "pour les thématiques sélectionnées"
export function getSelectedText(level: Level | null, lang: Lang, count = 1): string {
  if (!level) return ALL_LEVELS[lang];
  return `${FOR[lang]} ${getLevelVars(level, "", lang, count).selected}`;
}