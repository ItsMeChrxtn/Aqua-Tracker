const GrowthRecord = require('../models/GrowthRecord');
const MortalityRecord = require('../models/MortalityRecord');
const StockingRecord = require('../models/StockingRecord');
const HarvestRecord = require('../models/HarvestRecord');
const Species = require('../models/Species');

// High-mortality alert threshold: cumulative mortality as a % of initial stock.
const HIGH_MORTALITY_THRESHOLD_PERCENT = 15;
// "Near harvest" means the latest avg weight is within this fraction of the
// species' recommended minimum harvest weight.
const NEAR_HARVEST_FRACTION = 0.85;

const READINESS_ORDER = ['growing', 'near_harvest', 'ready_for_harvest'];

async function sumField(Model, cycleId, field) {
  const rows = await Model.aggregate([
    { $match: { cycle: cycleId } },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ]);
  return rows.length ? rows[0].total : 0;
}

const getTotalMortality = (cycleId) => sumField(MortalityRecord, cycleId, 'quantity');
const getTotalHarvested = (cycleId) => sumField(HarvestRecord, cycleId, 'actualQuantity');

// Fish stocked into a cycle: the count it started with plus every later
// stocking record.
async function getTotalStocked(cycle) {
  return cycle.initialCount + (await sumField(StockingRecord, cycle._id, 'quantity'));
}

async function getLatestGrowth(cycleId) {
  return GrowthRecord.findOne({ cycle: cycleId }).sort({ date: -1 });
}

function computeReadiness(averageWeight, species) {
  if (!averageWeight || !species || !species.recommendedHarvestWeightMin) return 'growing';
  if (averageWeight >= species.recommendedHarvestWeightMin) return 'ready_for_harvest';
  if (averageWeight >= species.recommendedHarvestWeightMin * NEAR_HARVEST_FRACTION) return 'near_harvest';
  return 'growing';
}

// Records saved before batches existed have no batch number: they belong to
// the cycle's first batch (its initial stock).
const batchOf = (record) => record.batchNumber || 1;
const idOf = (ref) => (ref && ref._id ? ref._id : ref);

// "First batch" for the cycle's initial stock, then "Batch 2", "Batch 3"…
const batchLabel = (batchNumber) => (!batchNumber || batchNumber <= 1 ? 'First batch' : `Batch ${batchNumber}`);
const cycleLabel = (cycle) => (cycle?.cycleNumber ? `Cycle #${cycle.cycleNumber}` : cycle?.batchName || 'Cycle');

/**
 * Splits one cycle into its stocking batches and works out each batch's fish
 * count, latest sampled weight and harvest estimate. Pure: callers pass every
 * record of the cycle.
 *
 * A batch only adds kilos to the estimate once it has its own weight sample —
 * newly stocked fingerlings are not counted at another batch's weight.
 */
function summarizeBatches({ cycle, stockings = [], mortality = [], growth = [], harvests = [], speciesById = new Map() }) {
  const batches = new Map();
  const ensure = (n) => {
    if (!batches.has(n)) batches.set(n, { batchNumber: n, stocked: 0, mortality: 0, harvested: 0, harvestedKg: 0, species: null, stockingDate: null, latest: null });
    return batches.get(n);
  };

  const first = ensure(1);
  first.stocked = cycle.initialCount || 0;
  first.species = idOf(cycle.species);
  first.stockingDate = cycle.stockingDate;

  for (const s of stockings) {
    const b = ensure(batchOf(s));
    b.stocked += s.quantity || 0;
    if (!b.species) b.species = idOf(s.species) || idOf(cycle.species);
    if (!b.stockingDate || new Date(s.date) < new Date(b.stockingDate)) b.stockingDate = s.date;
  }
  for (const m of mortality) ensure(batchOf(m)).mortality += m.quantity || 0;
  for (const h of harvests) {
    const b = ensure(batchOf(h));
    b.harvested += h.actualQuantity || 0;
    b.harvestedKg += h.actualWeightKg || 0;
  }
  for (const g of growth) {
    const b = ensure(batchOf(g));
    if (!b.latest || new Date(g.date) >= new Date(b.latest.date)) b.latest = g;
  }

  return [...batches.values()]
    .sort((a, b) => a.batchNumber - b.batchNumber)
    .map((b) => {
      const speciesId = b.species || idOf(cycle.species);
      const species = speciesById.get(String(speciesId)) || (String(idOf(cycle.species)) === String(speciesId) && cycle.species?.name ? cycle.species : null);
      const currentCount = Math.max(b.stocked - b.mortality - b.harvested, 0);
      const averageWeight = b.latest ? b.latest.averageWeight : 0;
      const sampled = Boolean(b.latest);
      return {
        batchNumber: b.batchNumber,
        label: batchLabel(b.batchNumber),
        species: species ? { _id: species._id, name: species.name, waterType: species.waterType } : speciesId ? { _id: speciesId } : null,
        stockingDate: b.stockingDate,
        stocked: b.stocked,
        totalMortality: b.mortality,
        totalHarvested: b.harvested,
        harvestedKg: Math.round(b.harvestedKg * 100) / 100,
        currentCount,
        sampled,
        averageWeight,
        lastGrowthDate: b.latest ? b.latest.date : null,
        // Not sampled yet = not part of the estimate.
        estimatedHarvestKg: sampled ? Math.round(((currentCount * averageWeight) / 1000) * 100) / 100 : 0,
        readinessStatus: computeReadiness(averageWeight, species),
        recommendedHarvestWeightMin: species?.recommendedHarvestWeightMin ?? null,
        recommendedHarvestWeightMax: species?.recommendedHarvestWeightMax ?? null,
      };
    });
}

// Loads a cycle's records and returns its batches (see summarizeBatches).
async function getCycleBatches(cycle) {
  const [stockings, mortality, growth, harvests] = await Promise.all([
    StockingRecord.find({ cycle: cycle._id }).select('batchNumber quantity species date').lean(),
    MortalityRecord.find({ cycle: cycle._id }).select('batchNumber quantity').lean(),
    GrowthRecord.find({ cycle: cycle._id }).select('batchNumber averageWeight date').lean(),
    HarvestRecord.find({ cycle: cycle._id }).select('batchNumber actualQuantity actualWeightKg').lean(),
  ]);
  const speciesIds = [...new Set([idOf(cycle.species), ...stockings.map((s) => idOf(s.species))].filter(Boolean).map(String))];
  const species = await Species.find({ _id: { $in: speciesIds } }).select('name waterType recommendedHarvestWeightMin recommendedHarvestWeightMax').lean();
  const speciesById = new Map(species.map((s) => [String(s._id), s]));
  return summarizeBatches({ cycle, stockings, mortality, growth, harvests, speciesById });
}

// Rolls a cycle's batches up into the cycle-wide numbers.
function combineBatches(cycle, batches) {
  const sum = (key) => batches.reduce((s, b) => s + b[key], 0);
  const totalStocked = sum('stocked');
  const totalMortality = sum('totalMortality');
  const totalHarvested = sum('totalHarvested');
  const currentCount = sum('currentCount');
  // Harvested fish survived, so only deaths lower the survival rate.
  const survivalRate = totalStocked > 0 ? (Math.max(totalStocked - totalMortality, 0) / totalStocked) * 100 : 0;

  // Average weight of the sampled fish still in the pond.
  const sampled = batches.filter((b) => b.sampled);
  const sampledCount = sampled.reduce((s, b) => s + b.currentCount, 0);
  const averageWeight = sampledCount > 0
    ? sampled.reduce((s, b) => s + b.currentCount * b.averageWeight, 0) / sampledCount
    : sampled.length
      ? sampled[sampled.length - 1].averageWeight
      : 0;

  // The cycle is as ready as its most advanced batch that still has fish.
  const withFish = batches.filter((b) => b.currentCount > 0);
  const readinessStatus = (withFish.length ? withFish : batches).reduce(
    (best, b) => (READINESS_ORDER.indexOf(b.readinessStatus) > READINESS_ORDER.indexOf(best) ? b.readinessStatus : best),
    'growing'
  );
  const lastGrowthDate = sampled.reduce((latest, b) => (!latest || new Date(b.lastGrowthDate) > new Date(latest) ? b.lastGrowthDate : latest), null);

  return {
    cycleId: cycle._id,
    fishpondId: cycle.fishpond?._id || cycle.fishpond,
    species: cycle.species,
    initialCount: cycle.initialCount,
    totalStocked,
    totalHarvested,
    totalMortality,
    currentCount,
    averageWeight: Math.round(averageWeight * 100) / 100,
    survivalRate: Number(survivalRate.toFixed(2)),
    estimatedHarvestKg: Number(batches.reduce((s, b) => s + b.estimatedHarvestKg, 0).toFixed(2)),
    readinessStatus,
    recommendedHarvestWeightMin: cycle.species ? cycle.species.recommendedHarvestWeightMin : null,
    recommendedHarvestWeightMax: cycle.species ? cycle.species.recommendedHarvestWeightMax : null,
    lastGrowthDate,
    isHighMortality: totalStocked > 0 && (totalMortality / totalStocked) * 100 >= HIGH_MORTALITY_THRESHOLD_PERCENT,
    batches,
  };
}

// Computes the live harvest estimate for a production cycle.
// `cycle` should be populated with `species`.
async function computeHarvestEstimate(cycle) {
  return combineBatches(cycle, await getCycleBatches(cycle));
}

module.exports = {
  HIGH_MORTALITY_THRESHOLD_PERCENT,
  NEAR_HARVEST_FRACTION,
  getTotalMortality,
  getTotalHarvested,
  getTotalStocked,
  getLatestGrowth,
  computeReadiness,
  summarizeBatches,
  combineBatches,
  getCycleBatches,
  computeHarvestEstimate,
  batchLabel,
  cycleLabel,
};
