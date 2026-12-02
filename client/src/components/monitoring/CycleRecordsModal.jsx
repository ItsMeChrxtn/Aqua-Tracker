import { useEffect, useState } from 'react';
import { stockingApi, feedingApi, mortalityApi, growthApi } from '../../api/fishponds';
import { reportApi } from '../../api/misc';
import { downloadFile } from '../../utils/download';
import toast from '../../utils/notify';
import Modal from '../ui/Modal';
import ExportMenu from '../ui/ExportMenu';
import DataTable from '../ui/DataTable';
import Spinner from '../ui/Spinner';
import { formatDate, formatNumber } from '../../utils/format';
import { cycleName, batchName } from '../../utils/cycleLabels';

// Which fish (species + batch) a mortality / growth record is for.
const fishColumn = {
  key: 'fish',
  header: 'Fish',
  render: (r) => (
    <div>
      <p>{r.species?.name || '—'}</p>
      <p className="text-[11px] text-slate-500">{batchName(r.batchNumber)}</p>
    </div>
  ),
  value: (r) => `${r.species?.name || ''} ${batchName(r.batchNumber)}`,
};

const SECTIONS = [
  {
    key: 'stocking',
    title: 'Stocking Records',
    api: stockingApi,
    columns: [
      {
        key: 'batch',
        header: 'Fish',
        render: (r) => (
          <div>
            <p>{r.species?.name || '—'}</p>
            <p className="text-[11px] text-slate-500">{batchName(r.batchNumber)}</p>
          </div>
        ),
      },
      { key: 'quantity', header: 'Fingerlings', render: (r) => (r.quantity ? `${formatNumber(r.quantity)} pcs` : 'Initial stock') },
      { key: 'source', header: 'Source / Supplier' },
    ],
  },
  {
    key: 'feeding',
    title: 'Feeding Records',
    api: feedingApi,
    columns: [
      { key: 'feedType', header: 'Feed Type' },
      { key: 'quantityKg', header: 'Quantity Fed', render: (r) => `${formatNumber(r.quantityKg, 1)} kg` },
    ],
  },
  {
    key: 'mortality',
    title: 'Mortality Records',
    api: mortalityApi,
    columns: [
      fishColumn,
      { key: 'quantity', header: 'Fish Lost', render: (r) => `${formatNumber(r.quantity)} pcs` },
      { key: 'cause', header: 'Cause / Observation' },
    ],
  },
  {
    key: 'growth',
    title: 'Growth Records',
    api: growthApi,
    columns: [
      fishColumn,
      { key: 'averageWeight', header: 'Avg. Weight', render: (r) => `${formatNumber(r.averageWeight)} g` },
      { key: 'sampleSize', header: 'Sample Size' },
    ],
  },
];

// Monitoring records logged for one production cycle. `only` limits it to
// some record types, e.g. ['mortality'] on the Mortality Overview.
export default function CycleRecordsModal({ row, onClose, only }) {
  const sections = only ? SECTIONS.filter((s) => only.includes(s.key)) : SECTIONS;
  const cycleTitle = row ? (row.cycleNumber ? cycleName(row) : row.batchName) : '';
  const [records, setRecords] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Exports this batch's stocking, feeding, mortality and growth records.
  const exportAs = async (type) => {
    setExporting(true);
    try {
      const params = { cycleId: row.cycleId };
      if (type === 'excel') await downloadFile(reportApi.exportExcelUrl(), 'aquatrack-batch-records.xlsx', params);
      else await downloadFile(reportApi.exportPdfUrl(), 'aquatrack-batch-records.pdf', params);
    } catch (err) {
      if (!err?.handled) toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  // The modal's content reads `row`, so render nothing once it is closed —
  // reading row.fishpondName after the X was pressed blanked the whole page.
  useEffect(() => {
    setRecords(null);
    if (!row) return;
    Promise.all(sections.map((s) => s.api.listForCycle(row.cycleId))).then((lists) =>
      setRecords(Object.fromEntries(sections.map((s, i) => [s.key, lists[i]])))
    );
  }, [row]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!row) return null;

  return (
    <Modal open={!!row} onClose={onClose} width="max-w-4xl" title={row ? `${row.fishpondName} — ${row.species}${cycleTitle ? ` (${cycleTitle})` : ''}` : ''}>
      {!records ? (
        <Spinner />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-500">Export the stocking, mortality and growth monitoring records of this cycle.</p>
            <ExportMenu onExport={exportAs} loading={exporting} subject={`the records of ${row.fishpondName}${cycleTitle ? ` (${cycleTitle})` : ''}`} />
          </div>
          {sections.map((s) => (
            <section key={s.key}>
              <h4 className="mb-2 text-sm font-semibold text-slate-900">
                {s.title} <span className="font-normal text-slate-400">({records[s.key].length})</span>
              </h4>
              <DataTable
                columns={[
                  { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
                  ...s.columns,
                  { key: 'notes', header: 'Notes', render: (r) => r.notes || '—' },
                ]}
                rows={records[s.key]}
                pageSize={5}
                searchable={records[s.key].length > 5 ? 'Search…' : false}
                emptyMessage={`No ${s.title.toLowerCase()} for this cycle.`}
              />
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}
