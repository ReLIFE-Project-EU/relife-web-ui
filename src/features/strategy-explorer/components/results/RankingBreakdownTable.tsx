/**
 * RankingBreakdownTable — "why this ranking" table. One row per package, one
 * column per ranking criterion showing the package's result against the
 * others, with the criterion's weight in the header and the score last.
 */

import { Text } from "@mantine/core";
import { IconChartBar } from "@tabler/icons-react";
import { ConceptExplainer } from "../../../../components/shared/ConceptExplainer";
import { MetricEyebrow } from "../../../../components/shared/MetricEyebrow";
import { ColorDot, ScoreBar } from "../../../../components/shared/ResultAtoms";
import {
  prefixedConceptLabel,
  relifeConcepts,
} from "../../../../constants/relifeConcepts";
import { formatNumber } from "../../../../utils/formatters";
import { RSE_PACKAGES } from "../../services/rsePackageCatalog";
import type { RSERankingResult } from "../../types";
import { PACKAGE_COLORS, RANKING_CRITERION_META } from "./rseResultsVm";
import classes from "./StrategyResults.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";

interface RankingBreakdownTableProps {
  rankings: RSERankingResult[];
}

export function RankingBreakdownTable({
  rankings,
}: RankingBreakdownTableProps) {
  if (rankings.length === 0) {
    return null;
  }

  return (
    <section className={classes.chartCard} aria-label="Ranking breakdown">
      <div className={classes.chartCardHead}>
        <IconChartBar size={16} />
        <h3>Why this ranking</h3>
        <ConceptExplainer conceptId="rse-ranking-score" />
      </div>
      <div className={shared.tableScroll}>
        <table className={`${shared.table} ${classes.rankingTable}`}>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Package</th>
              {rankings[0].criteria.map((criterion) => (
                <th key={criterion.key}>
                  {criterionLabel(criterion.key)}
                  <MetricEyebrow>
                    Weight {formatNumber(criterion.weight * 100)}%
                  </MetricEyebrow>
                </th>
              ))}
              <th>{relifeConcepts["rse-ranking-score"].label}</th>
            </tr>
          </thead>
          <tbody>
            {rankings.map((ranking) => (
              <tr key={ranking.packageId}>
                <td>
                  <Text component="span" fw={700}>
                    {ranking.rank}
                  </Text>
                </td>
                <td>
                  <div className={shared.rowName}>
                    <ColorDot color={PACKAGE_COLORS[ranking.packageId]} />
                    <span>{RSE_PACKAGES[ranking.packageId].label}</span>
                  </div>
                </td>
                {ranking.criteria.map((criterion) => (
                  <td key={criterion.key}>
                    <span className={classes.resultCell}>
                      <ScoreBar
                        color={PACKAGE_COLORS[ranking.packageId]}
                        pct={criterion.result * 100}
                      />
                      {formatNumber(criterion.result * 100)}
                    </span>
                  </td>
                ))}
                <td>
                  <Text component="span" fw={700} size="sm">
                    {formatNumber(ranking.score * 100)}
                  </Text>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function criterionLabel(key: string): string {
  const meta = RANKING_CRITERION_META[key];
  return meta ? prefixedConceptLabel(meta.conceptId, meta.prefix) : key;
}
