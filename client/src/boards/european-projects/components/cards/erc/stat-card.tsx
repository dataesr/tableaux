import { formatNumber, formatToRates, formatCurrency } from "../../../../../utils/format";
import "./styles.scss";

export type ViewMode = "pi" | "projects" | "funding";

export interface ErcStatCardData {
  title: string;
  code: string;
  subtitle?: string;
  evaluatedCount: number;
  successfulCount: number;
  fundingAmountEvaluated: number;
  fundingAmount: number;
  piCountSuccessful: number;
  piCountEvaluated: number;
}

interface ErcStatCardProps {
  data: ErcStatCardData;
  viewMode: ViewMode;
  accentColor?: string;
  badgeColor?: string;
}

export function ErcStatCard({ data, viewMode, accentColor, badgeColor }: ErcStatCardProps) {
  const badgeStyle = badgeColor ? { backgroundColor: `${badgeColor}20`, color: badgeColor } : undefined;

  const getRate = (successful: number, evaluated: number) => (evaluated > 0 ? successful / evaluated : 0);

  const stats = {
    projects: {
      evaluatedLabel: "Projets évalués",
      successfulLabel: "Projets lauréats",
      evaluatedValue: formatNumber(data.evaluatedCount),
      successfulValue: formatNumber(data.successfulCount),
      rate: getRate(data.successfulCount, data.evaluatedCount),
    },
    pi: {
      evaluatedLabel: "PI évalués",
      successfulLabel: "PI lauréats",
      evaluatedValue: formatNumber(data.piCountEvaluated),
      successfulValue: formatNumber(data.piCountSuccessful),
      rate: getRate(data.piCountSuccessful, data.piCountEvaluated),
    },
    funding: {
      evaluatedLabel: "Financements demandés",
      successfulLabel: "Financements obtenus",
      evaluatedValue: formatCurrency(data.fundingAmountEvaluated),
      successfulValue: formatCurrency(data.fundingAmount),
      rate: getRate(data.fundingAmount, data.fundingAmountEvaluated),
    },
  }[viewMode];

  return (
    <div className="erc-stat-card" style={accentColor ? { borderTopColor: accentColor } : undefined}>
      <div className="stat-card-header">
        <h4 className="stat-card-title">{data.title}</h4>
        <span className="stat-card-code" style={badgeStyle}>
          {data.code}
        </span>
      </div>
      {data.subtitle && <p className="stat-card-subtitle">{data.subtitle}</p>}

      <div className="stat-card-stats">
        <div className="stat-group evaluated">
          <div className="stat-label">{stats.evaluatedLabel}</div>
          <div className="stat-value">{stats.evaluatedValue}</div>
        </div>

        <div className="stat-group successful">
          <div className="stat-label">{stats.successfulLabel}</div>
          <div className="stat-value">{stats.successfulValue}</div>
        </div>
      </div>

      <div className="success-rate">
        <span className="rate-label">Taux de succès</span>
        <span className="rate-value">{formatToRates(stats.rate)}</span>
      </div>
    </div>
  );
}

export function ErcStatCardSkeleton({ hasSubtitle = false }: { hasSubtitle?: boolean }) {
  return (
    <div className="erc-stat-card">
      <div className="stat-card-header">
        <div className="loader-skeleton" style={{ width: "60%", height: "1rem" }}></div>
        <div className="loader-skeleton" style={{ width: "3rem", height: "1.5rem" }}></div>
      </div>

      {hasSubtitle && <div className="loader-skeleton" style={{ width: "90%", height: "0.875rem", marginBottom: "1rem" }}></div>}

      <div className="stat-card-stats">
        <div className="stat-group">
          <div className="loader-skeleton" style={{ width: "80%", height: "0.75rem", marginBottom: "0.25rem" }}></div>
          <div className="loader-skeleton" style={{ width: "50%", height: "1.5rem" }}></div>
        </div>
        <div className="stat-group">
          <div className="loader-skeleton" style={{ width: "80%", height: "0.75rem", marginBottom: "0.25rem" }}></div>
          <div className="loader-skeleton" style={{ width: "50%", height: "1.5rem" }}></div>
        </div>
      </div>
    </div>
  );
}