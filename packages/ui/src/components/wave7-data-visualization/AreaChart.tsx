import { CartesianSeriesChart } from '../cartesian-series.tsx';
import type { CartesianSeriesChartProps } from '../cartesian-series.tsx';

export type AreaChartProps = CartesianSeriesChartProps;

export function AreaChart(props: AreaChartProps) {
  return (
    <CartesianSeriesChart
      {...props}
      slot="area-chart"
      variant="area"
      zeroBaseline
    />
  );
}
