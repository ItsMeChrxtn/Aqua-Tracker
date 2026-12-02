const Inspection = require('../models/Inspection');
const FisherfolkApplication = require('../models/FisherfolkApplication');
const asyncHandler = require('../utils/asyncHandler');
const { ApiError } = require('../middleware/errorHandler');
const { logActivity } = require('../utils/activityLog');
const { createNotification } = require('../utils/notify');
const { syncApprovedFishponds } = require('../utils/inspection');

const OWNER_FIELDS = 'name email phone barangay address status createdAt';

const LIST_POPULATE = [
  { path: 'fishpond', select: 'name barangay address areaSize' },
  { path: 'owner', select: 'name email phone barangay' },
  { path: 'approvedBy', select: 'name' },
  { path: 'inspectedBy', select: 'name' },
];

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function readFee(value, label) {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new ApiError(400, `${label} must be a number of at least 0`);
  if (n > 10000000) throw new ApiError(400, `${label} is too large`);
  return Math.round(n * 100) / 100;
}

const FEE_LABELS = {
  fishpondOperation: 'Fishpond or oyster culture operation',
  catchingFry: 'Catching bangus fry or kawag-kawag',
  fishCorrals: 'Fish corrals operation',
  fishingGear: 'Fishing gear license',
};

// GET /api/inspections?status=for_inspection|inspected
const listInspections = asyncHandler(async (req, res) => {
  await syncApprovedFishponds();
  const filter = {};
  if (req.query.status) {
    if (!['for_inspection', 'inspected'].includes(req.query.status)) throw new ApiError(400, 'Invalid status');
    filter.status = req.query.status;
  }
  const inspections = await Inspection.find(filter).populate(LIST_POPULATE).sort({ approvedAt: -1 });
  res.json({ success: true, inspections });
});

// GET /api/inspections/:id — everything about the owner and the fishpond
const getInspection = asyncHandler(async (req, res) => {
  const inspection = await Inspection.findById(req.params.id).populate([
    { path: 'fishpond', select: '-verifyCode' },
    { path: 'owner', select: OWNER_FIELDS },
    { path: 'approvedBy', select: 'name' },
    { path: 'inspectedBy', select: 'name' },
  ]);
  if (!inspection) throw new ApiError(404, 'Inspection not found');
  const fisherfolk = await FisherfolkApplication.findOne({ owner: inspection.owner?._id || inspection.owner })
    .select('-verifyCode -processedBy')
    .lean();
  res.json({ success: true, inspection, fisherfolk });
});

function readArea(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new ApiError(400, 'Fishpond area must be a number of hectares, zero or more');
  return Math.round(n * 10000) / 10000;
}

// PUT /api/inspections/:id/order-of-payment — the admin fills in the amounts due
const saveOrderOfPayment = asyncHandler(async (req, res) => {
  const inspection = await Inspection.findById(req.params.id).populate('fishpond', 'name');
  if (!inspection) throw new ApiError(404, 'Inspection not found');

  const body = req.body || {};
  const name = String(body.name || '').trim();
  if (!name) throw new ApiError(400, 'Name is required');
  const fees = {};
  for (const key of Inspection.FEE_KEYS) fees[key] = readFee(body.fees?.[key], FEE_LABELS[key]);
  const totalAmount = Math.round(Object.values(fees).reduce((sum, n) => sum + n, 0) * 100) / 100;
  if (totalAmount <= 0) throw new ApiError(400, 'Enter at least one amount due');

  const date = body.date ? new Date(body.date) : new Date();
  if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Invalid date');

  const firstTime = inspection.status !== 'inspected';
  inspection.orderOfPayment = {
    name: name.slice(0, 120),
    address: String(body.address || '').trim().slice(0, 200),
    areaHectares: readArea(body.areaHectares),
    date,
    fees,
    totalAmount,
    signatory: String(body.signatory || '').trim().slice(0, 120),
  };
  inspection.remarks = String(body.remarks || '').trim().slice(0, 500) || undefined;
  inspection.status = 'inspected';
  inspection.inspectedBy = req.user._id;
  inspection.inspectedAt = new Date();
  await inspection.save();

  await createNotification({
    user: inspection.owner,
    fishpond: inspection.fishpond?._id,
    type: 'general',
    message: `${firstTime ? 'Your' : 'An updated'} Order of Payment for "${inspection.fishpond?.name || 'your fishpond'}" is ready: ${peso(totalAmount)}. Please pay at the Municipal Treasurer's Office.`,
  });
  await logActivity(req, {
    action: firstTime ? 'APPROVE' : 'UPDATE',
    targetType: 'Inspection',
    targetId: inspection._id,
    details: `${firstTime ? 'Inspected' : 'Updated order of payment for'} ${inspection.inspectionNo} (${peso(totalAmount)})`,
  });

  await inspection.populate(LIST_POPULATE);
  res.json({ success: true, inspection });
});

module.exports = { listInspections, getInspection, saveOrderOfPayment };
