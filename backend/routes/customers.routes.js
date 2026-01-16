const express = require('express');
const {
  getCustomersController,
  createCustomerController,
  getCustomerBehaviorController,
  matchCustomerController
} = require('../controllers/customers.controller');


const router = express.Router();

router.get('/', getCustomersController);
router.post('/', createCustomerController);

router.post('/match', matchCustomerController);


router.get('/:id/behavior', getCustomerBehaviorController);

module.exports = router;