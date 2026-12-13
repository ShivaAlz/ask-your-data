type TooltipLine = { label: string; value: string | number };

type ChartTooltipProps = {
  title: string;
  lines: TooltipLine[];
};

export const ChartTooltip = ({ title, lines }: ChartTooltipProps) => (
  <div className="tooltip">
    <div className="tooltip-title">{title}</div>
    {lines.map((line) => (
      <div key={line.label} className="tooltip-line">
        <span>{line.label}</span>
        <strong>{line.value}</strong>
      </div>
    ))}
  </div>
);
