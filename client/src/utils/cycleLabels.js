// Production cycles are always shown as "Cycle #N"; the stocking batches in
// a cycle as "First batch" (its initial stock), "Batch 2", "Batch 3"…

export const cycleName = (cycle) => (cycle?.cycleNumber ? `Cycle #${cycle.cycleNumber}` : cycle?.batchName || '—');

export const batchName = (batchNumber) => (!batchNumber || batchNumber <= 1 ? 'First batch' : `Batch ${batchNumber}`);

// Kept for older callers: the cycle's display name.
export const batchLabel = cycleName;

// "Bangus (Milkfish) — Cycle #1": the fish first, since owners pick by fish.
export const fishLabel = (cycle) => `${cycle?.species?.name || 'Unknown species'} — ${cycleName(cycle)}`;

// A growth / mortality / harvest record's own fish and batch:
// "Tilapia — Cycle #1 · Batch 2".
export const recordFishLabel = (record) =>
  `${(record?.species || record?.cycle?.species)?.name || 'Unknown species'} — ${cycleName(record?.cycle)} · ${batchName(record?.batchNumber)}`;

// A batch from a harvest estimate (estimate.batches[i]) in a given cycle.
export const batchOptionLabel = (cycle, batch) =>
  `${batch.species?.name || cycle?.species?.name || 'Unknown species'} — ${cycleName(cycle)} · ${batchName(batch.batchNumber)}`;
