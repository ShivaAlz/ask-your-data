import { useState, type ReactNode } from "react";

export type TableColumn<Row> = {
  label: string;
  value: (row: Row) => string | number;
  numeric?: boolean;
};

type ChartCardProps<Row> = {
  title: string;
  subtitle: string;
  rows: Row[];
  columns: TableColumn<Row>[];
  children: ReactNode;
  // For charts that still say something without rows, such as a map of a decade with no studies.
  keepChartWhenEmpty?: boolean;
};

// Every chart can be switched to a plain table, so no value is only readable from the picture.
export const ChartCard = <Row,>({
  title,
  subtitle,
  rows,
  columns,
  children,
  keepChartWhenEmpty = false,
}: ChartCardProps<Row>) => {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2>{title}</h2>
          <p className="subtitle">{subtitle}</p>
        </div>
        <button type="button" className="ghost-button" onClick={() => setShowTable((value) => !value)}>
          {showTable ? "Chart" : "Table"}
        </button>
      </header>
      {rows.length === 0 && (showTable || !keepChartWhenEmpty) ? (
        <p className="empty">No studies in this selection.</p>
      ) : showTable ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.label} className={column.numeric ? "numeric" : undefined}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.label} className={column.numeric ? "numeric" : undefined}>
                      {column.value(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart">{children}</div>
      )}
    </section>
  );
};
