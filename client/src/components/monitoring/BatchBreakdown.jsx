import Badge from '../ui/Badge';
import { formatNumber, READINESS_LABEL, READINESS_BADGE_CLASS } from '../../utils/format';
import { batchName } from '../../utils/cycleLabels';

// One row per stocking batch of a cycle (estimate.batches). A batch adds kilos
// to the harvest estimate only once it has its own weight sample.
export default function BatchBreakdown({ batches = [], cycleSpecies }) {
  if (!batches.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <th className="px-2 py-2">Fish / Batch</th>
            <th className="px-2 py-2 text-right">Remaining</th>
            <th className="px-2 py-2 text-right">Avg. Weight</th>
            <th className="px-2 py-2 text-right">Est. Harvest</th>
            <th className="px-2 py-2">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {batches.map((b) => (
            <tr key={b.batchNumber}>
              <td className="px-2 py-2">
                <p className="font-medium text-slate-900">{b.species?.name || cycleSpecies?.name || '—'}</p>
                <p className="text-[11px] text-slate-500">{batchName(b.batchNumber)}</p>
              </td>
              <td className="px-2 py-2 text-right">{formatNumber(b.currentCount)}</td>
              <td className="px-2 py-2 text-right">{b.sampled ? `${formatNumber(b.averageWeight)} g` : <span className="text-xs text-slate-400">No sample yet</span>}</td>
              <td className="px-2 py-2 text-right">
                {b.sampled ? `${formatNumber(b.estimatedHarvestKg, 2)} kg` : <span className="text-xs text-slate-400">Not counted yet</span>}
              </td>
              <td className="px-2 py-2">
                {b.currentCount > 0 ? (
                  <Badge className={READINESS_BADGE_CLASS[b.readinessStatus]}>{READINESS_LABEL[b.readinessStatus]}</Badge>
                ) : (
                  <Badge className="border-slate-300 bg-slate-100 text-slate-600">Harvested</Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
