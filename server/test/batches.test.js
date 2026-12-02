// Unit tests for the per-batch harvest estimate.
// Run with: npm test (inside server/)
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeBatches, combineBatches, batchLabel } = require('../src/utils/calculations');

const bangus = { _id: 'sp-bangus', name: 'Bangus (Milkfish)', recommendedHarvestWeightMin: 250, recommendedHarvestWeightMax: 400 };
const tilapia = { _id: 'sp-tilapia', name: 'Tilapia', recommendedHarvestWeightMin: 200, recommendedHarvestWeightMax: 300 };
const speciesById = new Map([[bangus._id, bangus], [tilapia._id, tilapia]]);
const cycle = { _id: 'c1', cycleNumber: 1, initialCount: 100, species: bangus, stockingDate: new Date('2026-11-10') };

test('a newly stocked batch adds no kilos until it has its own weight sample', () => {
  const batches = summarizeBatches({
    cycle,
    stockings: [
      { batchNumber: 1, isInitial: true, species: bangus._id, date: new Date('2026-11-10') },
      { batchNumber: 2, quantity: 10, species: tilapia._id, date: new Date('2026-12-02') },
    ],
    mortality: [{ batchNumber: 1, quantity: 15 }],
    growth: [{ batchNumber: 1, averageWeight: 250, date: new Date('2026-11-30') }],
    speciesById,
  });
  assert.equal(batches.length, 2);
  assert.equal(batches[0].currentCount, 85);
  assert.equal(batches[0].estimatedHarvestKg, 21.25); // 85 × 250 g
  assert.equal(batches[0].readinessStatus, 'ready_for_harvest');
  assert.equal(batches[1].species.name, 'Tilapia');
  assert.equal(batches[1].sampled, false);
  assert.equal(batches[1].estimatedHarvestKg, 0, 'unsampled fingerlings are not counted at another batch weight');

  const total = combineBatches(cycle, batches);
  assert.equal(total.currentCount, 95);
  assert.equal(total.totalStocked, 110);
  assert.equal(total.estimatedHarvestKg, 21.25);
  assert.equal(total.averageWeight, 250, 'average weight is of sampled fish only');
});

test('nothing is estimated before the first weight sample', () => {
  const total = combineBatches(cycle, summarizeBatches({ cycle, speciesById }));
  assert.equal(total.estimatedHarvestKg, 0);
  assert.equal(total.readinessStatus, 'growing');
});

test('records saved before batches existed count toward the first batch', () => {
  const batches = summarizeBatches({
    cycle,
    stockings: [{ quantity: 50, date: new Date('2026-11-10') }, { quantity: 5, date: new Date('2026-11-19') }],
    mortality: [{ quantity: 10 }],
    harvests: [{ actualQuantity: 20, actualWeightKg: 5 }],
    growth: [{ averageWeight: 100, date: new Date('2026-11-20') }],
    speciesById,
  });
  assert.equal(batches.length, 1);
  assert.equal(batches[0].stocked, 155);
  assert.equal(batches[0].currentCount, 125);
  assert.equal(batches[0].estimatedHarvestKg, 12.5);
});

test('batch labels', () => {
  assert.equal(batchLabel(1), 'First batch');
  assert.equal(batchLabel(undefined), 'First batch');
  assert.equal(batchLabel(3), 'Batch 3');
});
