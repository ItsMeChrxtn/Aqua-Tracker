const fs = require('fs');
const path = require('path');
const StoredFile = require('../models/StoredFile');

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');

// Express handler for GET /uploads/:name — the database copy first, then
// files saved on disk before uploads moved to the database.
async function serveUpload(req, res, next) {
  try {
    const name = path.basename(req.params.name);
    const file = await StoredFile.findOne({ name }).select('contentType data updatedAt').lean();
    if (!file) return next();
    res.set('Content-Type', file.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(Buffer.from(file.data.buffer || file.data));
  } catch (err) {
    return next(err);
  }
}

// Buffer of an uploaded file ("/uploads/<name>"), from the database or disk.
async function readUpload(url) {
  if (!url) return null;
  const name = path.basename(url);
  const file = await StoredFile.findOne({ name }).select('data').lean();
  if (file) return Buffer.from(file.data.buffer || file.data);
  const onDisk = path.join(uploadsDir, name);
  return fs.existsSync(onDisk) ? fs.readFileSync(onDisk) : null;
}

module.exports = { serveUpload, readUpload, uploadsDir };
