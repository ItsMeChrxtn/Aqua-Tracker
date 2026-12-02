import { useEffect, useState } from 'react';
import toast from '../../utils/notify';
import { inspectionApi } from '../../api/inspections';
import { apiErrorMessage, assetUrl } from '../../api/client';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import IconButton from '../../components/ui/IconButton';
import Modal from '../../components/ui/Modal';
import Spinner from '../../components/ui/Spinner';
import StatCard from '../../components/ui/StatCard';
import FishpondPhoto from '../../components/ui/FishpondPhoto';
import { Field, Select, Textarea } from '../../components/ui/FormField';
import ApplicationSummary from '../../components/fisherfolk/ApplicationSummary';
import OrderOfPayment from '../../components/inspection/OrderOfPayment';
import { FEE_ROWS, feeTotal, printOrderOfPayment } from '../../utils/orderOfPayment';
import { formatArea, formatCapacity, formatDate, formatNumber } from '../../utils/format';
import { APPLICATION_STATUS, fullName } from '../../utils/fisherfolk';
import { localTodayISO } from '../../utils/dates';

const STATUS = {
  for_inspection: { label: 'For Inspection', className: 'bg-amber-50 text-amber-700 border-amber-300' },
  inspected: { label: 'Inspected', className: 'bg-leaf-50 text-leaf-700 border-leaf-300' },
};

const peso = (n) => `₱${formatNumber(n || 0, 2)}`;
const toISODate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : localTodayISO());

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{children || '—'}</span>
    </div>
  );
}

function DocLink({ label, url, name }) {
  if (!url) return <Row label={label}>Not submitted</Row>;
  return (
    <Row label={label}>
      <a href={assetUrl(url)} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
        {name || 'Open document'} ↗
      </a>
    </Row>
  );
}

// Order of payment values for the form: the saved one, or a draft filled from
// the owner's FishR application / fishpond.
function orderDraft(inspection, fisherfolk) {
  const saved = inspection.orderOfPayment;
  if (inspection.status === 'inspected' && saved) {
    return {
      name: saved.name || '',
      address: saved.address || '',
      areaHectares: saved.areaHectares !== undefined && saved.areaHectares !== null ? String(saved.areaHectares) : '',
      date: toISODate(saved.date),
      signatory: saved.signatory || '',
      fees: Object.fromEntries(FEE_ROWS.map((r) => [r.key, saved.fees?.[r.key] ? String(saved.fees[r.key]) : ''])),
      remarks: inspection.remarks || '',
    };
  }
  const fishpond = inspection.fishpond || {};
  const ffAddress = fisherfolk?.address;
  const address = ffAddress?.barangay
    ? [ffAddress.street, ffAddress.barangay, ffAddress.municipality || 'Noveleta', ffAddress.province || 'Cavite'].filter(Boolean).join(', ')
    : [fishpond.address, fishpond.barangay, 'Noveleta', 'Cavite'].filter(Boolean).join(', ');
  return {
    name: (fisherfolk && fullName({ ...fisherfolk, salutation: '' })) || inspection.owner?.name || '',
    address,
    // Prefilled from the registered area (stored in square meters).
    areaHectares: fishpond.areaSize ? String(Math.round((fishpond.areaSize / 10000) * 10000) / 10000) : '',
    date: localTodayISO(),
    signatory: '',
    fees: Object.fromEntries(FEE_ROWS.map((r) => [r.key, ''])),
    remarks: '',
  };
}

export default function Inspections() {
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [mode, setMode] = useState(null); // 'view' | 'inspect'
  const [detail, setDetail] = useState(null); // { inspection, fisherfolk }
  const [detailLoading, setDetailLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    inspectionApi
      .list(statusFilter ? { status: statusFilter } : {})
      .then(setInspections)
      .catch((err) => toast.error(apiErrorMessage(err, 'Failed to load inspections')))
      .finally(() => setLoading(false));
  };

  useEffect(load, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (row, nextMode) => {
    setMode(nextMode);
    setDetail(null);
    setOrder(null);
    setDetailLoading(true);
    try {
      const data = await inspectionApi.get(row._id);
      setDetail(data);
      setOrder(orderDraft(data.inspection, data.fisherfolk));
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load the inspection'));
      setMode(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const close = () => {
    setMode(null);
    setDetail(null);
    setOrder(null);
  };

  const save = async (e) => {
    e.preventDefault();
    if (feeTotal(order.fees) <= 0) return toast.error('Enter at least one amount due.');
    setSaving(true);
    try {
      const { remarks, ...rest } = order;
      const fees = Object.fromEntries(FEE_ROWS.map((r) => [r.key, Number(order.fees[r.key]) || 0]));
      const saved = await inspectionApi.saveOrderOfPayment(detail.inspection._id, { ...rest, fees, remarks });
      toast.success(`Order of payment saved — ${peso(saved.orderOfPayment?.totalAmount)}. The owner has been notified.`);
      setDetail((d) => ({ ...d, inspection: { ...d.inspection, ...saved, fishpond: d.inspection.fishpond, owner: d.inspection.owner } }));
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to save the order of payment'));
    } finally {
      setSaving(false);
    }
  };

  const print = () => {
    if (!printOrderOfPayment(order, detail?.inspection?.inspectionNo)) toast.error('Allow pop-ups for this site to print the order of payment.');
  };

  const counts = {
    total: inspections.length,
    pending: inspections.filter((i) => i.status === 'for_inspection').length,
    done: inspections.filter((i) => i.status === 'inspected').length,
  };

  const inspection = detail?.inspection;
  const fishpond = inspection?.fishpond;
  const owner = inspection?.owner;
  const fisherfolk = detail?.fisherfolk;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Inspection</h2>
          <p className="text-sm text-slate-600">
            Fishponds approved by the Agriculture Office. Inspect each one and issue the Order of Payment.
          </p>
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-48" aria-label="Status">
          <option value="">All statuses</option>
          <option value="for_inspection">For Inspection</option>
          <option value="inspected">Inspected</option>
        </Select>
      </div>

      {!statusFilter && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total" value={counts.total} icon="approval" />
          <StatCard label="For Inspection" value={counts.pending} icon="clock" tone="amber" />
          <StatCard label="Inspected" value={counts.done} icon="success" tone="emerald" />
        </div>
      )}

      <Card padded={false}>
        <div className="p-2">
          <DataTable
            loading={loading}
            searchable="Search inspection ID, name, fishpond…"
            emptyMessage="No fishponds waiting for inspection. Fishponds appear here once the Agriculture Office approves them."
            rows={[...inspections].sort((a, b) => (a.status === 'for_inspection' ? 0 : 1) - (b.status === 'for_inspection' ? 0 : 1))}
            columns={[
              { key: 'inspectionNo', header: 'Inspection ID', render: (i) => <span className="font-mono text-xs font-semibold text-slate-800">{i.inspectionNo}</span> },
              { key: 'name', header: 'Name', render: (i) => i.owner?.name || '—', value: (i) => i.owner?.name },
              {
                key: 'fishpond',
                header: 'Fishpond',
                render: (i) =>
                  i.fishpond ? (
                    <div>
                      <p className="font-medium text-slate-900">{i.fishpond.name}</p>
                      <p className="text-xs text-slate-500">{i.fishpond.barangay}</p>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Deleted fishpond</span>
                  ),
                value: (i) => i.fishpond?.name,
              },
              { key: 'approvedAt', header: 'Approval Date', render: (i) => formatDate(i.approvedAt), value: (i) => i.approvedAt },
              {
                key: 'status',
                header: 'Status',
                render: (i) => <Badge className={STATUS[i.status]?.className}>{STATUS[i.status]?.label}</Badge>,
                value: (i) => STATUS[i.status]?.label,
              },
              {
                key: 'amount',
                header: 'Amount Due',
                render: (i) => (i.status === 'inspected' ? peso(i.orderOfPayment?.totalAmount) : '—'),
                value: (i) => i.orderOfPayment?.totalAmount || 0,
              },
              {
                key: 'actions',
                header: '',
                render: (i) => (
                  <div className="flex gap-1.5">
                    <IconButton icon="eye" label="View owner & fishpond details" tone="brand" onClick={() => open(i, 'view')} />
                    <IconButton
                      icon="approval"
                      label={i.status === 'inspected' ? 'View / edit order of payment' : 'Inspect'}
                      tone="success"
                      onClick={() => open(i, 'inspect')}
                    />
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Card>

      {/* View: everything about the owner and the fishpond */}
      <Modal open={mode === 'view'} onClose={close} title={inspection ? `${inspection.inspectionNo} — Details` : 'Details'} width="max-w-4xl">
        {detailLoading || !inspection ? (
          <Spinner />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <Badge className={STATUS[inspection.status]?.className}>{STATUS[inspection.status]?.label}</Badge>
              <span>
                Approved by {inspection.approvedBy?.name || 'the Agriculture Office'} on {formatDate(inspection.approvedAt)}
              </span>
              {inspection.status === 'inspected' && (
                <span>
                  · Inspected by {inspection.inspectedBy?.name || 'admin'} on {formatDate(inspection.inspectedAt)} · {peso(inspection.orderOfPayment?.totalAmount)}
                </span>
              )}
            </div>

            <section className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Owner</h4>
              <div className="grid gap-x-6 sm:grid-cols-2">
                <Row label="Name">{owner?.name}</Row>
                <Row label="Email">{owner?.email}</Row>
                <Row label="Phone">{owner?.phone}</Row>
                <Row label="Barangay">{owner?.barangay}</Row>
                <Row label="Account status">{owner?.status}</Row>
                <Row label="Registered">{formatDate(owner?.createdAt)}</Row>
              </div>
            </section>

            {fishpond ? (
              <section className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Fishpond</h4>
                <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
                  <FishpondPhoto src={fishpond.imageUrl} alt={fishpond.name} fit="contain" className="h-40 w-full rounded-xl bg-slate-100" />
                  <div className="grid gap-x-6 sm:grid-cols-2">
                    <Row label="Name">{fishpond.name}</Row>
                    <Row label="Barangay">{fishpond.barangay}</Row>
                    <Row label="Address">{fishpond.address}</Row>
                    <Row label="Area">{formatArea(fishpond.areaSize)}</Row>
                    <Row label="Capacity">{formatCapacity(fishpond.capacity)}</Row>
                    <Row label="Registered">{formatDate(fishpond.createdAt)}</Row>
                    <Row label="Map pin">
                      {fishpond.location?.lat != null ? `${fishpond.location.lat.toFixed(5)}, ${fishpond.location.lng.toFixed(5)}` : ''}
                    </Row>
                    <DocLink label="MOA" url={fishpond.moaUrl} name={fishpond.moaName} />
                    <DocLink label="SPA" url={fishpond.spaUrl} name={fishpond.spaName} />
                  </div>
                </div>
              </section>
            ) : (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">This fishpond has since been deleted.</p>
            )}

            <section className="rounded-xl border border-slate-200 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Fisherfolk Registration (FishR)</h4>
                {fisherfolk && (
                  <Badge className={APPLICATION_STATUS[fisherfolk.status]?.className}>{APPLICATION_STATUS[fisherfolk.status]?.label || fisherfolk.status}</Badge>
                )}
              </div>
              {fisherfolk && fisherfolk.status !== 'draft' ? (
                <ApplicationSummary application={fisherfolk} />
              ) : (
                <p className="text-sm text-slate-500">The owner has not submitted a fisherfolk registration yet.</p>
              )}
            </section>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>Close</Button>
              <Button icon="approval" onClick={() => setMode('inspect')}>
                {inspection.status === 'inspected' ? 'Order of Payment' : 'Inspect'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Inspect: the order of payment permit, with the amounts due */}
      <Modal open={mode === 'inspect'} onClose={close} title={inspection ? `Inspect ${inspection.inspectionNo}` : 'Inspect'} width="max-w-3xl">
        {detailLoading || !inspection || !order ? (
          <Spinner />
        ) : (
          <form onSubmit={save} className="space-y-4">
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">{fishpond?.name || 'Deleted fishpond'}</span> · {owner?.name}. Fill in the amount due for each
              particular; the total is computed automatically.
            </p>
            <div className="overflow-x-auto">
              <OrderOfPayment value={order} onChange={setOrder} editable />
            </div>
            <Field label="Inspection remarks" hint="Internal notes, not printed">
              <Textarea value={order.remarks} maxLength={500} onChange={(e) => setOrder({ ...order, remarks: e.target.value })} placeholder="e.g. Pond dikes and gates in good condition" />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="text-sm text-slate-600">
                Total amount due: <span className="font-display text-lg font-semibold text-slate-900">{peso(feeTotal(order.fees))}</span>
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setMode('view')}>View Details</Button>
                {inspection.status === 'inspected' && (
                  <Button type="button" variant="secondary" icon="report" onClick={print}>Print</Button>
                )}
                <Button type="submit" icon="check" loading={saving}>
                  {inspection.status === 'inspected' ? 'Update Order of Payment' : 'Save & Mark Inspected'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
