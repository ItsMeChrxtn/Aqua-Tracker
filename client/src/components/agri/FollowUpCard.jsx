import { useEffect, useState } from 'react';
import { reportApi } from '../../api/misc';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import DataTable from '../ui/DataTable';
import { formatDate } from '../../utils/format';

// "Fishponds to Follow Up" — shown on the Agriculture Office and Admin dashboards.
export default function FollowUpCard() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    reportApi.staffInsights().then(setRows).catch(() => setRows([]));
  }, []);

  return (
    <Card title="Fishponds to Follow Up" subtitle="Active cycles with no recent records, high mortality, slow growth or ready for harvest" padded={false}>
      <div className="p-2">
        <DataTable
          columns={[
            { key: 'fishpondName', header: 'Fishpond', render: (r) => <div><p className="font-medium text-slate-900">{r.fishpondName}</p><p className="text-[11px] text-slate-500">{r.barangay}</p></div> },
            { key: 'owner', header: 'Owner', render: (r) => <div><p>{r.owner || '—'}</p>{r.ownerPhone && <p className="text-[11px] text-slate-500">{r.ownerPhone}</p>}</div> },
            { key: 'cycle', header: 'Cycle', render: (r) => `${r.cycle || '—'} · ${r.species || ''}` },
            { key: 'reasons', header: 'Why', render: (r) => <div className="flex flex-wrap gap-1">{r.reasons.map((x) => <Badge key={x} className={x === 'Ready for harvest' ? 'bg-leaf-50 text-leaf-700 border-leaf-300' : 'bg-amber-50 text-amber-700 border-amber-300'}>{x}</Badge>)}</div>, value: (r) => r.reasons.join(' ') },
            { key: 'lastRecordDate', header: 'Last Record', render: (r) => (r.lastRecordDate ? formatDate(r.lastRecordDate) : 'None yet') },
          ]}
          rows={rows || []}
          keyField="cycleId"
          loading={rows === null}
          pageSize={5}
          emptyMessage="No fishpond needs a follow-up right now."
        />
      </div>
    </Card>
  );
}
