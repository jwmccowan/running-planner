"use client";

import { useState } from "react";
import { usePlan } from "../plan-context";
import AgainstChart from "./AgainstChart";
import BigStepsList from "./BigStepsList";
import BlocksChart from "./BlocksChart";
import EasyChart from "./EasyChart";
import InsightGroup from "./InsightGroup";
import LongRunChart from "./LongRunChart";
import MixChart from "./MixChart";
import RanChart from "./RanChart";

// The Insights tab: every chart but the load chart, each telling one story. Titles name the chart; the answer is
// written above it. Hovering a week marks it in every chart; clicking opens its sheet (in the panel beside the
// charts on a laptop, over them on a phone)
const InsightsTab = () => {
  const { summaries, shownWeek, isDesktop } = usePlan();
  const [hovered, setHovered] = useState<number | null>(null);
  if (summaries.length === 0) return null;
  const focus = hovered ?? (isDesktop ? shownWeek : null);

  return (
    <div className="pb-6">
      <InsightGroup>What you&apos;ve run</InsightGroup>
      <RanChart focus={focus} onHover={setHovered} />
      <BlocksChart focus={focus} onHover={setHovered} />
      <InsightGroup>Big steps</InsightGroup>
      <BigStepsList focus={focus} />
      <InsightGroup>The build</InsightGroup>
      <AgainstChart focus={focus} onHover={setHovered} />
      <LongRunChart focus={focus} onHover={setHovered} />
      <InsightGroup>The mix</InsightGroup>
      <EasyChart focus={focus} onHover={setHovered} />
      <MixChart focus={focus} onHover={setHovered} />
    </div>
  );
};

export default InsightsTab;
