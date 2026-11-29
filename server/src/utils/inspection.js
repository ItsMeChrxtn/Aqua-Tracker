const Inspection = require('../models/Inspection');
const Fishpond = require('../models/Fishpond');

// Next number for the year, e.g. INS-2026-0007.
async function nextInspectionNo(date = new Date()) {
  const prefix = `INS-${date.getFullYear()}-`;
  const last = await Inspection.findOne({ inspectionNo: new RegExp(`^${prefix}`) })
    .sort({ inspectionNo: -1 })
    .select('inspectionNo')
    .lean();
  const n = last ? Number(last.inspectionNo.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(n).padStart(4, '0')}`;
}

// Puts an approved fishpond in the admin's inspection queue (once).
async function ensureInspection(fishpond) {
  const existing = await Inspection.findOne({ fishpond: fishpond._id });
  if (existing) return existing;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await Inspection.create({
        inspectionNo: await nextInspectionNo(fishpond.approvedAt || new Date()),
        fishpond: fishpond._id,
        owner: fishpond.owner,
        approvedBy: fishpond.approvedBy,
        approvedAt: fishpond.approvedAt || new Date(),
      });
    } catch (err) {
      // Two approvals at the same moment can pick the same number; retry.
      if (err.code !== 11000) throw err;
      const raced = await Inspection.findOne({ fishpond: fishpond._id });
      if (raced) return raced;
    }
  }
  throw new Error('Could not assign an inspection number');
}

// Fishponds approved before this module existed get queued too.
async function syncApprovedFishponds() {
  const queued = await Inspection.distinct('fishpond');
  const missing = await Fishpond.find({ status: 'approved', _id: { $nin: queued } }).sort({ approvedAt: 1 });
  for (const fishpond of missing) await ensureInspection(fishpond);
}

module.exports = { ensureInspection, syncApprovedFishponds };
