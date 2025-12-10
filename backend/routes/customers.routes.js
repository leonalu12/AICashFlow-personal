const express = require('express');
const { getCustomersController, createCustomerController } = require('../controllers/customers.controller');

const router = express.Router();

router.get('/', getCustomersController);
router.post('/', createCustomerController);

module.exports = router;