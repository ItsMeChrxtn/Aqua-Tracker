const multer = require('multer');
const path = require('path');
const { ApiError } = require('./errorHandler');
const StoredFile = require('../models/StoredFile');

const IMAGE_TYPES = /^image\/(png|jpe?g|webp|gif)$/i;
// MOA / SPA may be a photo of the paper or the document file itself.
const DOCUMENT_TYPES = /^(image\/(png|jpe?g|webp|gif)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/i;
const DOCUMENT_FIELDS = ['moa', 'spa', 'barangayCert'];

const fileFilter = (req, file, cb) => {
  if (DOCUMENT_FIELDS.includes(file.fieldname)) {
    if (DOCUMENT_TYPES.test(file.mimetype)) return cb(null, true);
    return cb(new ApiError(400, 'MOA, SPA and Barangay Certification must be a photo (png, jpg, webp) or a PDF / Word file'));
  }
  if (IMAGE_TYPES.test(file.mimetype)) return cb(null, true);
  return cb(new ApiError(400, 'Only image files (png, jpg, webp, gif) are allowed'));
};

const parser = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// Saves each uploaded file to the database and sets `file.filename`, so
// controllers keep storing "/uploads/<filename>" as before.
async function persist(req, res, next) {
  try {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
    for (const file of files) {
      const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 10);
      const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      await StoredFile.create({ name, contentType: file.mimetype, size: file.size, originalName: file.originalname, data: file.buffer });
      file.filename = name;
      file.buffer = undefined;
    }
    next();
  } catch (err) {
    next(err);
  }
}

// Same API as a multer instance; each returns [parse, save] middleware.
module.exports = {
  single: (field) => [parser.single(field), persist],
  fields: (fields) => [parser.fields(fields), persist],
  array: (field, max) => [parser.array(field, max), persist],
};
