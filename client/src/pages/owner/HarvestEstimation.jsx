import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from '../../utils/notify';
import { cycleApi, harvestApi } from '../../api/fishponds';
import { reportApi } from '../../api/misc';
import { apiErrorMessage } from '../../api/client';
import { useOwnerFishponds } from '../../hooks/useOwnerFishponds';
import { downloadFile } from '../../utils/download';
import ExportMenu from '../../components/ui/ExportMenu';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import DataTable from '../../components/ui/DataTable';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/ui/Icon';
import { Select, Field, Input, Textarea } from '../../components/ui/FormField';
import LineTrendChart from '../../components/charts/LineTrendChart';
import CycleAnalyticsPanel from '../../components/monitoring/CycleAnalyticsPanel';
import { formatDate, formatNumber, READINESS_LABEL, READINESS_BADGE_CLASS } from '../../utils/format';
import { localTodayISO } from '../../utils/dates';
import { cycleName, batchName } from '../../utils/cycleLabels';
import BatchBreakdown from '../../components/monitoring/BatchBreakdown';

const EMPTY_HARVEST = { date: localTodayISO(), batchNumber: '', actualWeightKg: '', partial: false, notes: '' };

const READINESS_COPY = {
  growing: 'Fish are still growing toward the recommended harvest weight. Keep monitoring!',
  near_harvest: 'Fish are approaching the recommended harvest weight — plan your harvest logistics soon.',
  ready_for_harvest: 'Fish have reached the recommended harvest weight and are ready for harvest.',
};

export default function HarvestEstimation() {
  const { fishponds, loading: loadingFishponds } = useOwnerFishponds();
  const [fishpondId, setFishpondId] = useState('');
  const [cycles, setCycles] = useState([]);
  const [cycleId, setCycleId] = useState('');
  const [estimate, setEstimate] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [harvestModalOpen, setHarvestModalOpen] = useState(false);
  const [harvestForm, setHarvestForm] = useState(EMPTY_HARVEST);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!fishpondId && fishponds.length > 0) setFishpondId(fishponds[0]._id);
  }, [fishponds, fishpondId]);

  useEffect(() => {
    reportApi.ownerSummary().then((res) => setSummary(res.productionSummary));
  }, []);

  useEffect(() => {
    if (!fishpondId) return;
    cycleApi.listForFishpond(fishpondId, { status: 'active' }).then((list) => {
      setCycles(list);
      setCycleId(list[0]?._id || '');
    });
  }, [fishpondId]);

  useEffect(() => {
    if (!cycleId) {
      setEstimate(null);
      setAnalytics(null);
      setHistory([]);
      return;
    }
    setLoading(true);
    const cycle = cycles.find((c) => c._id === cycleId);
    Promise.all([
      harvestApi.getEstimate(cycleId),
      harvestApi.history(fishpondId, cycle?.species?._id ? { speciesId: cycle.species._id } : undefined),
      cycleApi.analytics(cycleId).catch(() => null),
    ])
      .then(([est, logs, stats]) => {
        setEstimate(est);
        setAnalytics(stats);
        setHistory([...logs].reverse());
      })
      .finally(() => setLoading(false));
  }, [cycleId, cycles, fishpondId]);

  const [exporting, setExporting] = useState(false);
  // Only the fishpond picked above goes into the report.
  const exportReport = async (type) => {
    const pond = fishponds.find((f) => f._id === fishpondId);
    const base = `aquatrack-harvest-${(pond?.name || 'report').replace(/[^\w-]+/g, '-').toLowerCase()}`;
    setExporting(true);
    try {
      if (type === 'excel') await downloadFile(reportApi.exportExcelUrl(), `${base}.xlsx`, { fishpondId });
      else await downloadFile(reportApi.exportPdfUrl(), `${base}.pdf`, { fishpondId });
    } catch (err) {
      if (!err?.handled) toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  // Batches that still have fish; the most advanced one is picked first.
  const harvestable = (estimate?.batches || []).filter((b) => b.currentCount > 0);
  const openHarvest = () => {
    const order = ['ready_for_harvest', 'near_harvest', 'growing'];
    const first = [...harvestable].sort((a, b) => order.indexOf(a.readinessStatus) - order.indexOf(b.readinessStatus))[0];
    setHarvestForm({ ...EMPTY_HARVEST, date: localTodayISO(), batchNumber: first ? String(first.batchNumber) : '' });
    setHarvestModalOpen(true);
  };
  const harvestBatch = harvestable.find((b) => String(b.batchNumber) === String(harvestForm.batchNumber));

  const submitHarvest = async (e) => {
    e.preventDefault();
    if (!harvestBatch) return toast.error('Choose which fish (batch) you harvested.');
    if (!(Number(harvestForm.actualWeightKg) > 0)) return toast.error('Enter the kilos harvested.');
    setSaving(true);
    try {
      const res = await harvestApi.logHarvest(cycleId, {
        date: harvestForm.date,
        batchNumber: harvestBatch.batchNumber,
        actualWeightKg: Number(harvestForm.actualWeightKg),
        partial: harvestForm.partial,
        notes: harvestForm.notes,
      });
      toast.success(
        res.closed
          ? `${formatNumber(res.harvest.actualWeightKg, 2)} kg harvested — the cycle is now closed. List it for buyers in Product Management.`
          : `${formatNumber(res.harvest.actualWeightKg, 2)} kg harvested. List it for buyers in Product Management.`
      );
      setHarvestModalOpen(false);
      setHarvestForm(EMPTY_HARVEST);
      // The harvest goes to Product Management, already picked in "Add Product".
      navigate(`/owner/products?harvest=${res.harvest._id}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to log harvest'));
    } finally {
      setSaving(false);
    }
  };

  if (loadingFishponds) return null;
  if (fishponds.length === 0) {
    return <EmptyState icon="harvest" title="No approved fishponds yet" message="Register and get a fishpond approved to see harvest estimates." />;
  }

  const growthTrend = history.map((l) => ({ x: formatDate(l.date), averageWeight: l.averageWeight }));
  const harvestTrend = history.map((l) => ({ x: formatDate(l.date), estimatedHarvestKg: l.estimatedHarvestKg }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Harvest Estimation</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={fishpondId} onChange={(e) => setFishpondId(e.target.value)} className="w-52">
            {fishponds.map((f) => (
              <option key={f._id} value={f._id}>{f.name}</option>
            ))}
          </Select>
          <Select value={cycleId} onChange={(e) => setCycleId(e.target.value)} className="w-48">
            {cycles.length === 0 && <option value="">No active batch</option>}
            {cycles.map((c) => (
              <option key={c._id} value={c._id}>{cycleName(c)} — {c.species?.name}</option>
            ))}
          </Select>
          <ExportMenu onExport={exportReport} loading={exporting} subject={`the report for ${fishponds.find((f) => f._id === fishpondId)?.name || 'this fishpond'}`} />
        </div>
      </div>

      {loading && <Spinner />}

      {!loading && !estimate && (
        <EmptyState icon="harvest" title="No active production cycle" message="Start a production cycle from the fishpond's detail page to see a harvest estimate." />
      )}

      {!loading && estimate && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Total Stocked Fish" value={formatNumber(estimate.totalStocked)} icon="fish" tone="brand" />
            <StatCard label="Remaining Fish" value={formatNumber(estimate.currentCount)} icon="fish" tone="sky" />
            <StatCard label="Average Weight" value={`${formatNumber(estimate.averageWeight)} g`} icon="growth" tone="violet" />
            <StatCard label="Survival Rate" value={`${estimate.survivalRate}%`} icon="survival" tone="emerald" />
            <StatCard label="Estimated Harvest" value={`${formatNumber(estimate.estimatedHarvestKg, 1)} kg`} icon="harvest" tone="amber" />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card title="Growth Trend (Average Weight)" className="lg:col-span-2">
              <LineTrendChart data={growthTrend} series={[{ key: 'averageWeight', label: 'Avg. Weight (g)' }]} valueFormatter={(v) => `${v} g`} />
            </Card>
            <Card title="Harvest Readiness Status">
              <div className="flex flex-col items-center justify-center gap-2.5 py-2 text-center">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full ${
                    estimate.readinessStatus === 'ready_for_harvest' ? 'bg-emerald-100 text-emerald-600' : estimate.readinessStatus === 'near_harvest' ? 'bg-sky-100 text-sky-600' : 'bg-amber-100 text-amber-600'
                  }`}
                >
                  <Icon name={estimate.readinessStatus === 'ready_for_harvest' ? 'success' : 'clock'} className="h-7 w-7" />
                </div>
                <Badge className={READINESS_BADGE_CLASS[estimate.readinessStatus]}>{READINESS_LABEL[estimate.readinessStatus]}</Badge>
                <p className="text-xs text-slate-600">{READINESS_COPY[estimate.readinessStatus]}</p>
                <p className="text-xs text-slate-400">
                  Recommended: {estimate.recommendedHarvestWeightMin}–{estimate.recommendedHarvestWeightMax} g · Current: {formatNumber(estimate.averageWeight)} g
                </p>
                {estimate.readinessStatus === 'ready_for_harvest' && (
                  <Button size="sm" className="mt-1.5" onClick={openHarvest}>Log Harvest</Button>
                )}
              </div>
            </Card>
          </div>

          {estimate.batches?.length > 0 && (
            <Card title="Fish in this Cycle" subtitle="A batch is added to the estimated harvest only after it has its own weight sample (growth record).">
              <BatchBreakdown batches={estimate.batches} cycleSpecies={estimate.species} />
            </Card>
          )}

          <CycleAnalyticsPanel analytics={analytics} />

          <Card title="Estimated Harvest Trend (kg)">
            <LineTrendChart data={harvestTrend} series={[{ key: 'estimatedHarvestKg', label: 'Est. Harvest (kg)' }]} valueFormatter={(v) => `${v} kg`} />
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card title="Harvest Estimation Summary" className="lg:col-span-2" padded={false}>
              <div className="p-2">
                <DataTable
                  columns={[
                    { key: 'fishpondName', header: 'Fishpond' },
                    { key: 'species', header: 'Species' },
                    { key: 'stocked', header: 'Stocked', render: (r) => formatNumber(r.stocked) },
                    { key: 'remaining', header: 'Remaining', render: (r) => formatNumber(r.remaining) },
                    { key: 'survivalRate', header: 'Survival %' },
                    { key: 'estimatedHarvestKg', header: 'Est. Harvest (kg)' },
                    { key: 'readinessStatus', header: 'Status', render: (r) => <Badge className={READINESS_BADGE_CLASS[r.readinessStatus]}>{READINESS_LABEL[r.readinessStatus]}</Badge> },
                  ]}
                  rows={summary || []}
                  keyField="cycleId"
                />
              </div>
            </Card>
            <Card title="Estimation Details">
              <dl className="space-y-2 text-sm">
                {[
                  ['Total Stocked Fish', formatNumber(estimate.totalStocked)],
                  ['Total Mortality', formatNumber(estimate.totalMortality)],
                  ['Already Harvested', formatNumber(estimate.totalHarvested)],
                  ['Remaining Fish', formatNumber(estimate.currentCount)],
                  ['Average Weight (current)', `${formatNumber(estimate.averageWeight)} g`],
                  ['Survival Rate', `${estimate.survivalRate}%`],
                  ['Estimated Harvest', `${formatNumber(estimate.estimatedHarvestKg, 1)} kg`],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between border-b border-slate-200 pb-1.5">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="font-medium text-slate-700">{value}</dd>
                  </div>
                ))}
                <p className="pt-1 text-xs italic text-slate-400">
                  Estimate = for each sampled batch, its remaining fish × its latest average weight. Batches with no weight sample yet are not counted.
                </p>
              </dl>
            </Card>
          </div>
        </>
      )}

      <Modal open={harvestModalOpen} onClose={() => setHarvestModalOpen(false)} title="Log Actual Harvest">
        <form onSubmit={submitHarvest} className="space-y-4">
          <Field label="Harvest Date" required>
            <Input type="date" required value={harvestForm.date} onChange={(e) => setHarvestForm({ ...harvestForm, date: e.target.value })} />
          </Field>
          <Field label="Fish Harvested" required>
            <Select required value={harvestForm.batchNumber} onChange={(e) => setHarvestForm({ ...harvestForm, batchNumber: e.target.value })}>
              {harvestable.length === 0 && <option value="">No fish left in this cycle</option>}
              {harvestable.map((b) => (
                <option key={b.batchNumber} value={b.batchNumber}>
                  {b.species?.name || estimate?.species?.name} — {batchName(b.batchNumber)} ({formatNumber(b.currentCount)} fish)
                </option>
              ))}
            </Select>
          </Field>
          {harvestBatch && (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
              <span className="text-slate-600">Estimated harvest</span>
              {harvestBatch.sampled ? (
                <b className="text-slate-900">
                  {formatNumber(harvestBatch.estimatedHarvestKg, 2)} kg
                  <span className="ml-1 text-xs font-normal text-slate-500">
                    ({formatNumber(harvestBatch.currentCount)} fish × {formatNumber(harvestBatch.averageWeight)} g)
                  </span>
                </b>
              ) : (
                <span className="text-xs text-slate-500">No weight sample yet</span>
              )}
            </div>
          )}
          <Field label="Actual Quantity Harvested (kg)" required hint="The total weight of the fish you harvested, in kilos.">
            <Input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              required
              value={harvestForm.actualWeightKg}
              onChange={(e) => setHarvestForm({ ...harvestForm, actualWeightKg: e.target.value })}
              placeholder="e.g. 15"
            />
          </Field>
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              checked={harvestForm.partial}
              disabled={harvestBatch && !harvestBatch.sampled}
              onChange={(e) => setHarvestForm({ ...harvestForm, partial: e.target.checked })}
            />
            <span>
              Partial harvest — some fish are still in the pond
              <span className="block text-xs text-slate-500">
                {harvestBatch && !harvestBatch.sampled ? 'Needs a weight sample first, to tell how many fish were taken.' : 'Leave unchecked if you harvested the whole batch.'}
              </span>
            </span>
          </label>
          <Field label="Notes">
            <Textarea value={harvestForm.notes} onChange={(e) => setHarvestForm({ ...harvestForm, notes: e.target.value })} />
          </Field>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            {harvestForm.partial
              ? 'A partial harvest keeps this batch active with the rest of the fish.'
              : 'This harvests every remaining fish of this batch. The cycle closes once no fish are left.'}{' '}
            The harvest will be ready to list in Product Management.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setHarvestModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!harvestBatch}>Confirm Harvest</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
