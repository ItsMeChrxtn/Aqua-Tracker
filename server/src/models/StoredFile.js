const mongoose = require('mongoose');

// Uploaded photos and documents, kept in the database. Hosting disks are wiped
// on every redeploy/restart, which is why photos used to disappear.
const storedFileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true }, // served at /uploads/<name>
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    originalName: { type: String },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StoredFile', storedFileSchema);
