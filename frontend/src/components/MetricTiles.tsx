import type { MetricStatus } from '../api/types';
import { fmtNumber, metricLabel } from '../utils/format';

const statusText: Record<string, string> = { Optimal: 'Tối ưu', Low: 'Thấp', High: 'Cao', Unknown: '' };

export function MetricTiles({ metrics }: { metrics: MetricStatus[] }) {
  if (metrics.length === 0) return <p className="muted small">Chưa có số liệu cảm biến</p>;
  return (
    <div className="metrics">
      {metrics.map((m) => {
        const meta = metricLabel[m.metric] ?? { label: m.metric, unit: '' };
        const tone = m.status === 'Optimal' ? 'good' : m.status === 'Unknown' ? '' : 'warn';
        return (
          <div key={m.metric} className={`metric metric-${tone}`}>
            <div className="metric-label">{meta.label}</div>
            <div className="metric-value">{fmtNumber(m.value, 1)}<span className="unit">{meta.unit}</span></div>
            <div className="metric-range small">
              {m.optimalMin != null && m.optimalMax != null ? `${fmtNumber(m.optimalMin)}–${fmtNumber(m.optimalMax)}` : ''}
              {statusText[m.status] && <strong> · {statusText[m.status]}</strong>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
