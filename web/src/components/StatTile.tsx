type StatTileProps = {
  label: string;
  value: string;
  note?: string;
};

export const StatTile = ({ label, value, note }: StatTileProps) => (
  <div className="stat-tile">
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    {note && <div className="stat-note">{note}</div>}
  </div>
);
