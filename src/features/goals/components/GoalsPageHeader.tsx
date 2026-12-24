import type { ComponentProps } from "react";
import { OverviewPanel } from "./OverviewPanel";

export function GoalsPageHeader({ title, ...overview }: ComponentProps<typeof OverviewPanel> & { title: string }) {
  return (
    <header className="goals-page-header">
      <h1>{title}</h1>
      <OverviewPanel {...overview} />
    </header>
  );
}
