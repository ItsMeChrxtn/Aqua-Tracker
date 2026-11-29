const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { listInspections, getInspection, saveOrderOfPayment } = require('../controllers/inspectionController');

const router = express.Router();

// Inspection is the Main Admin's step, after the Agriculture Office approves a fishpond.
router.use(protect, authorize('admin'));

router.get('/', listInspections);
router.get('/:id', getInspection);
router.put('/:id/order-of-payment', saveOrderOfPayment);

module.exports = router;
