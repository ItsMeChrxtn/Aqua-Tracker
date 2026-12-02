const asyncHandler = require('./asyncHandler');
const { ApiError } = require('../middleware/errorHandler');
const ProductionCycle = require('../models/ProductionCycle');
const { loadCycleWithAccess, loadFishpondWithAccess } = require('./access');
const { logActivity } = require('./activityLog');

function buildDateFilter(query) {
  if (!query.from && !query.to) return undefined;
  const range = {};
  if (query.from) range.$gte = new Date(query.from);
  if (query.to) range.$lte = new Date(query.to);
  return range;
}

/**
 * Builds list/create/remove handlers shared by StockingRecord, GrowthRecord,
 * MortalityRecord, and FeedingRecord — the four monitoring-record types.
 *
 * - listByCycle: records for one production cycle (a single species/batch)
 * - listByFishpond: records across ALL of a fishpond's cycles (past + current
 *   batches), optionally narrowed by speciesId — this is what the monitoring
 *   charts use so history and species filtering work as requested.
 * - create: always cycle-scoped (a new reading belongs to the active batch)
 */
// Optional hooks: `prepare` can validate against the cycle and adjust the data
// before it is saved; `onRemoved` runs after a record is deleted.
function createRecordHandlers(Model, { targetType, pickFields, onCreated, prepare, beforeRemove, onRemoved }) {
  const listByCycle = asyncHandler(async (req, res) => {
    const cycle = await loadCycleWithAccess(req.user, req.params.cycleId);
    const filter = { cycle: cycle._id };
    const dateFilter = buildDateFilter(req.query);
    if (dateFilter) filter.date = dateFilter;

    let query = Model.find(filter).sort({ date: 1 });
    if (Model.schema.path('species')) query = query.populate('species', 'name waterType');
    const records = await query;
    res.json({ success: true, records, cycle });
  });

  const listByFishpond = asyncHandler(async (req, res) => {
    const fishpond = await loadFishpondWithAccess(req.user, req.params.fishpondId);

    const cycleFilter = { fishpond: fishpond._id };
    if (req.query.speciesId) cycleFilter.species = req.query.speciesId;
    const cycles = await ProductionCycle.find(cycleFilter).populate('species').select('_id species batchName cycleNumber stockingDate status');

    const filter = { cycle: { $in: cycles.map((c) => c._id) } };
    const dateFilter = buildDateFilter(req.query);
    if (dateFilter) filter.date = dateFilter;

    let query = Model.find(filter).sort({ date: 1 });
    if (Model.schema.path('species')) query = query.populate('species', 'name waterType');
    const records = await query.populate({
      path: 'cycle',
      select: 'batchName cycleNumber species stockingDate initialCount status',
      populate: { path: 'species', select: 'name waterType' },
    });

    res.json({ success: true, records, cycles });
  });

  const create = asyncHandler(async (req, res) => {
    const cycle = await loadCycleWithAccess(req.user, req.params.cycleId);
    let data = pickFields(req.body);
    if (prepare) data = await prepare({ data, cycle, req });

    const record = await Model.create({
      cycle: cycle._id,
      fishpond: cycle.fishpond._id,
      recordedBy: req.user._id,
      ...data,
    });

    await logActivity(req, { action: 'CREATE', targetType, targetId: record._id, details: `Added ${targetType} record for ${cycle.fishpond.name}` });

    if (onCreated) await onCreated({ record, cycle, req });

    res.status(201).json({ success: true, record });
  });

  const remove = asyncHandler(async (req, res) => {
    const record = await Model.findById(req.params.id);
    if (!record) throw new ApiError(404, 'Record not found');
    await loadCycleWithAccess(req.user, record.cycle);
    if (beforeRemove) await beforeRemove({ record, req });

    await record.deleteOne();
    if (onRemoved) await onRemoved({ record, req });
    await logActivity(req, { action: 'DELETE', targetType, targetId: req.params.id, details: `Deleted ${targetType} record` });

    res.json({ success: true, message: 'Record deleted' });
  });

  return { listByCycle, listByFishpond, create, remove };
}

module.exports = { createRecordHandlers };
