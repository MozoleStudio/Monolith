import { CartesianSeriesChart } from '../cartesian-series.tsx';
import type { CartesianSeriesChartProps } from '../cartesian-series.tsx';

export interface LineChartProps extends CartesianSeriesChartProps {
  /** Defaults to true; set false for narrow high-mean variance with explicit range ticks. */
  zeroBaseline?: boolean;
}

export function LineChart({ zeroBaseline = true, ...props }: LineChartProps) {
  return (
    <CartesianSeriesChart
      {...props}
      slot="line-chart"
      variant="line"
      zeroBaseline={zeroBaseline}
    />
  );
}
