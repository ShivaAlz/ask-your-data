type LegendItem = { label: string; color: string; shape?: "dot" | "line" | "square" };

// Shown only when a chart has two series (highlighted regions vs all studies).
export const Legend = ({ items }: { items: LegendItem[] }) => (
  <div className="legend">
    {items.map((item) => (
      <span key={item.label} className="legend-item">
        <span className={`legend-key legend-${item.shape ?? "square"}`} style={{ background: item.color }} />
        {item.label}
      </span>
    ))}
  </div>
);
