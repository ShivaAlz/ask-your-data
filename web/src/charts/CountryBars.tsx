import { memo } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "../components/ChartCard";
import { ChartTooltip } from "../components/ChartTooltip";
import { useChartColors } from "../components/useChartColors";
import type { CountryPoint } from "../data/aggregate";

export const CountryBars = memo(({ countries }: { countries: CountryPoint[] }) => {
  const colors = useChartColors();
  const height = Math.max(160, countries.length * 28 + 24);

  return (
    <ChartCard
      title={countries.length ? `${countries[0].country} has the most studies (${countries[0].studies})` : "Where the studies come from"}
      subtitle="Number of published studies per country, top 12 in the highlighted regions"
      rows={countries}
      columns={[
        { label: "Country", value: (c) => c.country },
        { label: "Studies", value: (c) => c.studies, numeric: true },
        { label: "Avg per 1,000", value: (c) => c.avgPrevalence, numeric: true },
      ]}
    >
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={countries} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors.grid} horizontal={false} />
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="country"
            width={110}
            stroke={colors.axis}
            tick={{ fill: colors.textSecondary, fontSize: 12 }}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: colors.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as CountryPoint | undefined;
              if (!active || !point) return null;
              return (
                <ChartTooltip
                  title={point.country}
                  lines={[
                    { label: "Studies", value: point.studies },
                    { label: "Avg per 1,000", value: point.avgPrevalence },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="studies" fill={colors.series} barSize={16} radius={[0, 4, 4, 0]}>
            <LabelList dataKey="studies" position="right" fill={colors.textSecondary} fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
});
