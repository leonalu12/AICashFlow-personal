const { getCustomers, createCustomer } = require('../services/customers.services');

const getCustomersController = async (req, res) => {
    try {
        const customers = await getCustomers();
        res.status(200).json(customers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

const createCustomerController = async (req, res) => {
    try {
        const customer = await createCustomer(req.body);
        res.status(201).json(customer);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getCustomersController,
    createCustomerController
}