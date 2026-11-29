const express = require('express');
const rateLimit = require('express-rate-limit');
const { verify } = require('../controllers/publicController');
const { listPublicMarketplace, getPublicMarketplaceProduct } = require('../controllers/productController');

const router = express.Router();

// Marketplace browsing for visitors; placing an order still needs a buyer
// account. Filters refetch often, so it gets a looser limit than verification.
const browseLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false });
router.get('/marketplace/products', browseLimiter, listPublicMarketplace);
router.get('/marketplace/products/:id', browseLimiter, getPublicMarketplaceProduct);

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
router.get('/verify/:code', verify);

module.exports = router;
