const express = require('express');
const { getCustomersController, createCustomerController, getCustomerBehaviorController  } = require('../controllers/customers.controller');


const router = express.Router();

router.get('/', getCustomersController);
router.post('/', createCustomerController);

router.get('/:id/behavior', getCustomerBehaviorController);

module.exports = router;