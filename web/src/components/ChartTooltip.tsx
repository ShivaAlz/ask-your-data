type TooltipLine = { label: string; value: string | number };

type ChartTooltipProps = {
  title: string;
  lines: TooltipLine[];
  hint?: string;
};

export const ChartTooltip = ({ title, lines, hint }: ChartTooltipProps) => (
  <div className="tooltip">
    <div className="tooltip-title">{title}</div>
    {lines.map((line) => (
      <div key={line.label} className="tooltip-line">
        <span>{line.label}</span>
        <strong>{line.value}</strong>
      </div>
    ))}
    {hint && <div className="tooltip-hint">{hint}</div>}
  </div>
);
