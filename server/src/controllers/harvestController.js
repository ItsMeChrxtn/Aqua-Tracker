const HarvestEstimateLog = require('../models/HarvestEstimateLog');
const HarvestRecord = require('../models/HarvestRecord');
const ProductionCycle = require('../models/ProductionCycle');
const asyncHandler = require('../utils/asyncHandler');
const { ApiError } = require('../middleware/errorHandler');
const { loadCycleWithAccess, loadFishpondWithAccess } = require('../utils/access');
const { logActivity } = require('../utils/activityLog');
const Fishpond = require('../models/Fishpond');
const Product = require('../models/Product');
const { computeHarvestEstimate, batchLabel, cycleLabel } = require('../utils/calculations');
const { resolveBatch } = require('../utils/batches');
const { createNotification } = require('../utils/notify');

// GET /api/cycles/:cycleId/harvest-estimate — live computed estimate
const getEstimate = asyncHandler(async (req, res) => {
  const cycle = await loadCycleWithAccess(req.user, req.params.cycleId);
  const estimate = await computeHarvestEstimate(cycle);
  res.json({ success: true, estimate });
});

// GET /api/fishponds/:fishpondId/harvest-history?speciesId= — snapshot log, newest first
const getHistory = asyncHandler(async (req, res) => {
  const fishpond = await loadFishpondWithAccess(req.user, req.params.fishpondId);

  const filter = { fishpond: fishpond._id };
  if (req.query.speciesId) {
    const cycles = await ProductionCycle.find({ fishpond: fishpond._id, species: req.query.speciesId }).select('_id');
    filter.cycle = { $in: cycles.map((c) => c._id) };
  }

  const logs = await HarvestEstimateLog.find(filter)
    .populate({ path: 'cycle', select: 'batchName species', populate: { path: 'species', select: 'name' } })
    .sort({ date: -1 });
  res.json({ success: true, logs });
});

// POST /api/cycles/:cycleId/harvest — logs the harvest of one stocking batch,
// entered in kilos. A full harvest takes every remaining fish of the batch; a
// partial one takes about (kilos ÷ sampled weight) fish. The cycle closes once
// no fish remain in any batch.
const logHarvest = asyncHandler(async (req, res) => {
  const cycle = await loadCycleWithAccess(req.user, req.params.cycleId);
  if (cycle.status !== 'active') throw new ApiError(400, 'Only active cycles can be harvested');

  const { date, actualWeightKg, notes, partial } = req.body;
  if (!date || actualWeightKg === undefined || actualWeightKg === '') {
    throw new ApiError(400, 'Harvest date and the kilos harvested are required');
  }
  const kilos = Number(actualWeightKg);
  if (!Number.isFinite(kilos) || kilos <= 0) throw new ApiError(400, 'Kilos harvested must be a number greater than zero');

  const batch = await resolveBatch(cycle, req.body.batchNumber);
  if (batch.currentCount <= 0) throw new ApiError(400, `${batch.label} has no fish left to harvest.`);

  const isPartial = partial === true || partial === 'true';
  let quantity = batch.currentCount;
  if (isPartial) {
    if (!batch.averageWeight) {
      throw new ApiError(400, `${batch.label} has no weight sample yet, so a partial harvest cannot tell how many fish were taken. Add a growth record first, or harvest the whole batch.`);
    }
    quantity = Math.min(Math.max(Math.round((kilos * 1000) / batch.averageWeight), 1), batch.currentCount);
  }

  const harvest = await HarvestRecord.create({
    cycle: cycle._id,
    fishpond: cycle.fishpond._id,
    batchNumber: batch.batchNumber,
    species: batch.species?._id || cycle.species?._id,
    date,
    actualQuantity: quantity,
    actualWeightKg: Math.round(kilos * 100) / 100,
    harvestType: quantity >= batch.currentCount ? 'full' : 'partial',
    notes,
    recordedBy: req.user._id,
  });

  const { currentCount: remaining } = await computeHarvestEstimate(cycle);
  if (remaining === 0) {
    cycle.status = 'harvested';
    await cycle.save();
  }

  const fish = batch.species?.name || cycle.species?.name || 'fish';
  await createNotification({
    user: cycle.fishpond.owner,
    fishpond: cycle.fishpond._id,
    type: 'general',
    message: `Harvest logged for ${cycle.fishpond.name}: ${harvest.actualWeightKg} kg of ${fish} (${cycleLabel(cycle)} · ${batch.label}). You can now list it in Product Management.`,
  });
  await logActivity(req, { action: 'CREATE', targetType: 'HarvestRecord', targetId: harvest._id, details: `Logged harvest for ${cycle.fishpond.name}` });

  res.status(201).json({ success: true, harvest, cycle, remaining, batchRemaining: batch.currentCount - quantity, closed: remaining === 0 });
});

// GET /api/harvest-records — the owner's harvests, newest first, each with the
// product it is listed as (if any). Product Management's "Select Harvest
// Record" uses this.
const listMyHarvests = asyncHandler(async (req, res) => {
  const fishponds = await Fishpond.find({ owner: req.user._id }).select('_id');
  const harvests = await HarvestRecord.find({ fishpond: { $in: fishponds.map((f) => f._id) } })
    .populate('fishpond', 'name barangay')
    .populate('species', 'name waterType')
    .populate({ path: 'cycle', select: 'cycleNumber batchName species status', populate: { path: 'species', select: 'name waterType' } })
    .sort({ date: -1, createdAt: -1 })
    .lean();
  const products = await Product.find({ harvestRecord: { $in: harvests.map((h) => h._id) } }).select('harvestRecord name').lean();
  const usedBy = new Map(products.map((p) => [String(p.harvestRecord), { _id: p._id, name: p.name }]));

  res.json({
    success: true,
    harvests: harvests.map((h) => ({
      ...h,
      species: h.species || h.cycle?.species || null,
      batchNumber: h.batchNumber || 1,
      batchLabel: batchLabel(h.batchNumber),
      cycleLabel: cycleLabel(h.cycle),
      product: usedBy.get(String(h._id)) || null,
    })),
  });
});

module.exports = { getEstimate, getHistory, logHarvest, listMyHarvests };
