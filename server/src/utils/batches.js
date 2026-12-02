const { ApiError } = require('../middleware/errorHandler');
const { getCycleBatches } = require('./calculations');

// Checks that `batchNumber` is one of the cycle's stocking batches and returns
// it (with its species). No number given = the cycle's first batch.
async function resolveBatch(cycle, batchNumber) {
  const n = batchNumber === undefined || batchNumber === null || batchNumber === '' ? 1 : Number(batchNumber);
  if (!Number.isInteger(n) || n < 1) throw new ApiError(400, 'Choose which batch of fish this record is for');
  const batches = await getCycleBatches(cycle);
  const batch = batches.find((b) => b.batchNumber === n);
  if (!batch) throw new ApiError(400, `This cycle has no batch ${n}`);
  return batch;
}

module.exports = { resolveBatch };
