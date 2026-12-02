const mongoose = require('mongoose');

// Flow: owner registers a fishpond -> Agriculture Office staff approve it ->
// the fishpond lands here for the Main Admin to inspect and issue the
// Order of Payment (Municipal Agriculturist, Noveleta).
const FEE_KEYS = ['fishpondOperation', 'catchingFry', 'fishCorrals', 'fishingGear'];

const inspectionSchema = new mongoose.Schema(
  {
    inspectionNo: { type: String, required: true, unique: true, trim: true }, // INS-2026-0001
    fishpond: { type: mongoose.Schema.Types.ObjectId, ref: 'Fishpond', required: true, unique: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // agriculture staff
    approvedAt: { type: Date }, // when the staff approved the fishpond
    status: { type: String, enum: ['for_inspection', 'inspected'], default: 'for_inspection' },

    // Order of Payment (Sangguniang Bayan Ordinance No. 131-S-2017)
    orderOfPayment: {
      name: { type: String, trim: true },
      address: { type: String, trim: true },
      date: { type: Date },
      areaHectares: { type: Number, min: 0 }, // size of the fishpond, in hectares
      // License fee for the grant of fishery rights, in pesos
      fees: {
        fishpondOperation: { type: Number, min: 0, default: 0 }, // fishpond or oyster culture operation
        catchingFry: { type: Number, min: 0, default: 0 }, // catching bangus fry or kawag-kawag
        fishCorrals: { type: Number, min: 0, default: 0 }, // fish corrals operation
        fishingGear: { type: Number, min: 0, default: 0 }, // fishing gear license
      },
      totalAmount: { type: Number, min: 0, default: 0 },
      signatory: { type: String, trim: true }, // authorized signature above printed name
    },
    remarks: { type: String, trim: true },
    inspectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inspectedAt: { type: Date },
  },
  { timestamps: true }
);

inspectionSchema.index({ status: 1, approvedAt: -1 });
inspectionSchema.index({ owner: 1 });

inspectionSchema.statics.FEE_KEYS = FEE_KEYS;

module.exports = mongoose.model('Inspection', inspectionSchema);
