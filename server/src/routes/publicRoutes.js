const express = require('express');
const rateLimit = require('express-rate-limit');
const { verify } = require('../controllers/publicController');
const { listPublicMarketplace, getPublicMarketplaceProduct } = require('../controllers/productController');
const Species = require('../models/Species');
const asyncHandler = require('../utils/asyncHandler');

const listActiveSpecies = asyncHandler(async (req, res) => {
  const species = await Species.find({ isActive: true }).select('name waterType recommendedHarvestWeightMin recommendedHarvestWeightMax').sort({ name: 1 });
  res.json({ success: true, species });
});

const router = express.Router();

// Marketplace browsing for visitors; placing an order still needs a buyer
// account. Filters refetch often, so it gets a looser limit than verification.
const browseLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false });
router.get('/marketplace/products', browseLimiter, listPublicMarketplace);
router.get('/marketplace/products/:id', browseLimiter, getPublicMarketplaceProduct);
// The marketplace's species filter chips, for visitors who are not signed in.
router.get('/species', browseLimiter, listActiveSpecies);

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
router.get('/verify/:code', verify);

module.exports = router;
