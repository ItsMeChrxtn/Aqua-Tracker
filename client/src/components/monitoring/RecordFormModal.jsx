import { useEffect, useState } from 'react';
import toast from '../../utils/notify';
import { apiErrorMessage } from '../../api/client';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { Field, Input, Select, SelectWithOther, Textarea } from '../ui/FormField';
import { fishLabel, batchOptionLabel } from '../../utils/cycleLabels';
import { harvestApi } from '../../api/fishponds';
import { localTodayISO as todayISO } from '../../utils/dates';

function buildInitialForm(fields) {
  return fields.reduce((acc, f) => ({ ...acc, [f.name]: f.type === 'date' ? todayISO() : '' }), {});
}

/**
 * Form for logging one monitoring record (stocking / feeding / mortality /
 * growth) against one of the fishpond's active batches. `fields` describe the
 * inputs; a field with `loadOptions(fishpondId)` gets its choices on open.
 *
 * `perBatch` (growth / mortality): the fish picker lists every stocking batch
 * of the active cycles — each species stocked, with its batch — and the
 * record is saved against that batch.
 */
export default function RecordFormModal({ open, onClose, title, api, fields, fishpondId, activeCycles, onSaved, showCyclePicker = true, perBatch = false }) {
  const [form, setForm] = useState(() => buildInitialForm(fields));
  const [selectedCycle, setSelectedCycle] = useState('');
  const [batchOptions, setBatchOptions] = useState(null); // [{ key, cycleId, batchNumber, label, currentCount }]
  const [selectedBatch, setSelectedBatch] = useState('');
  const [fieldOptions, setFieldOptions] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(fields));
    setSelectedCycle(activeCycles[0]?._id || '');
    if (perBatch) {
      setBatchOptions(null);
      setSelectedBatch('');
      Promise.all(activeCycles.map((c) => harvestApi.getEstimate(c._id).then((e) => ({ cycle: c, batches: e.batches || [] }))))
        .then((list) => {
          const options = list.flatMap(({ cycle, batches }) =>
            batches
              .filter((b) => b.currentCount > 0)
              .map((b) => ({
                key: `${cycle._id}:${b.batchNumber}`,
                cycleId: cycle._id,
                batchNumber: b.batchNumber,
                currentCount: b.currentCount,
                label: `${batchOptionLabel(cycle, b)} (${b.currentCount.toLocaleString('en-PH')} fish)`,
              }))
          );
          setBatchOptions(options);
          setSelectedBatch(options[0]?.key || '');
        })
        .catch(() => setBatchOptions([]));
    }
    fields
      .filter((f) => f.loadOptions)
      .forEach((f) => f.loadOptions(fishpondId).then((options) => setFieldOptions((o) => ({ ...o, [f.name]: options }))));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const batch = perBatch ? (batchOptions || []).find((o) => o.key === selectedBatch) : null;

  const submit = async (e) => {
    e.preventDefault();
    if (perBatch && !batch) {
      toast.error('Choose which fish (batch) this record is for.');
      return;
    }
    if (!perBatch && !selectedCycle) {
      toast.error('This fishpond has no active production cycle yet. Start one from Fishpond List first.');
      return;
    }
    setSaving(true);
    try {
      const payload = {};
      fields.forEach((f) => {
        if (form[f.name] !== '') payload[f.name] = f.type === 'number' ? Number(form[f.name]) : form[f.name];
      });
      if (batch) payload.batchNumber = batch.batchNumber;
      await api.create(batch ? batch.cycleId : selectedCycle, payload);
      toast.success('Record saved');
      onClose();
      onSaved?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to save record'));
    } finally {
      setSaving(false);
    }
  };

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-4">
        {perBatch && activeCycles.length > 0 ? (
          <Field label="Fish Name" required hint="Every species stocked in the active cycle, with its batch">
            <Select required value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} disabled={batchOptions === null}>
              {batchOptions === null && <option value="">Loading…</option>}
              {batchOptions?.length === 0 && <option value="">No fish left in the active cycle</option>}
              {(batchOptions || []).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        ) : activeCycles.length > 0 ? (
          showCyclePicker && (
          <Field label="Fish Name" required>
            <Select value={selectedCycle} onChange={(e) => setSelectedCycle(e.target.value)}>
              {activeCycles.map((c) => (
                <option key={c._id} value={c._id}>
                  {fishLabel(c)}
                </option>
              ))}
            </Select>
          </Field>
          )
        ) : (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            No active production cycle for this fishpond. Start one from the fishpond&apos;s detail page first.
          </p>
        )}
        {fields.map((f) => (
          <Field key={f.name} label={f.label} required={f.required} hint={f.hint}>
            {f.type === 'textarea' ? (
              <Textarea value={form[f.name]} onChange={(e) => set(f.name, e.target.value)} />
            ) : f.type === 'select' ? (
              <Select required={f.required} value={form[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                <option value="">{f.placeholder || 'Select…'}</option>
                {(fieldOptions[f.name] || f.options || []).map((o) => (
                  <option key={o.value} value={o.value} disabled={o.disabled}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : f.type === 'selectWithOther' ? (
              <SelectWithOther
                options={f.options}
                placeholder={f.placeholder}
                otherPlaceholder={f.otherPlaceholder}
                required={f.required}
                value={form[f.name]}
                onChange={(value) => set(f.name, value)}
              />
            ) : (
              <Input
                type={f.type}
                step={f.type === 'number' ? 'any' : undefined}
                min={f.type === 'number' ? 0 : f.minToday ? todayISO() : undefined}
                required={f.required}
                value={form[f.name]}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}
          </Field>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={activeCycles.length === 0}>
            Save Record
          </Button>
        </div>
      </form>
    </Modal>
  );
}
