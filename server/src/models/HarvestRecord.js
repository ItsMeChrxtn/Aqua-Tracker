const mongoose = require('mongoose');

// Actual logged harvest of one stocking batch. The cycle closes once no fish
// remain in any of its batches. Harvests feed Product Management's
// "Select Harvest Record".
const harvestRecordSchema = new mongoose.Schema(
  {
    cycle: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionCycle', required: true },
    fishpond: { type: mongoose.Schema.Types.ObjectId, ref: 'Fishpond', required: true },
    date: { type: Date, required: true },
    // The stocking batch harvested (1 = the cycle's initial stock) and its species.
    batchNumber: { type: Number, min: 1, default: 1 },
    species: { type: mongoose.Schema.Types.ObjectId, ref: 'Species' },
    actualQuantity: { type: Number, required: true, min: 0 }, // fish taken out of the pond
    actualWeightKg: { type: Number, required: true, min: 0 }, // kilos harvested, entered by the owner
    // full = every remaining fish of the batch; partial leaves some in the pond.
    harvestType: { type: String, enum: ['full', 'partial'], default: 'full' },
    notes: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

harvestRecordSchema.index({ cycle: 1 });

module.exports = mongoose.model('HarvestRecord', harvestRecordSchema);
