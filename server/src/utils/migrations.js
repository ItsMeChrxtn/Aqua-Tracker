const ProductionCycle = require('../models/ProductionCycle');

// Every cycle is shown as "Cycle #N". Older cycles were named by hand
// ("first batch", "Batch 1"); give them a number (in stocking order, skipping
// numbers already used in the fishpond) and the matching name.
async function normalizeCycleNames() {
  const cycles = await ProductionCycle.find().select('fishpond cycleNumber batchName stockingDate createdAt').sort({ stockingDate: 1, createdAt: 1 }).lean();
  const byPond = new Map();
  for (const c of cycles) {
    const key = String(c.fishpond);
    if (!byPond.has(key)) byPond.set(key, []);
    byPond.get(key).push(c);
  }

  const ops = [];
  for (const list of byPond.values()) {
    const used = new Set(list.filter((c) => c.cycleNumber).map((c) => c.cycleNumber));
    let next = 1;
    for (const c of list) {
      let n = c.cycleNumber;
      if (!n) {
        while (used.has(next)) next += 1;
        n = next;
        used.add(n);
      }
      const name = `Cycle #${n}`;
      if (n !== c.cycleNumber || c.batchName !== name) {
        ops.push({ updateOne: { filter: { _id: c._id }, update: { $set: { cycleNumber: n, batchName: name } } } });
      }
    }
  }
  if (ops.length) {
    await ProductionCycle.bulkWrite(ops);
    console.log(`[migrate] renamed ${ops.length} production cycle(s) to "Cycle #N"`);
  }
}

async function runMigrations() {
  try {
    await normalizeCycleNames();
  } catch (err) {
    console.error('[migrate] failed:', err.message);
  }
}

module.exports = { runMigrations, normalizeCycleNames };
