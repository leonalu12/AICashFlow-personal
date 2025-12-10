const { supabase } = require('../config/supabase');

const getCustomers = async () => {
    try {
        const { data, error } = await supabase
            .from('customers')
            .select('*');
        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error fetching customer list:', error);
        throw error;
    }
}

const createCustomer = async (customer) => {
    try {
        // Validate required fields
        if (!customer.customer_name || !customer.identity_number || !customer.contact_email) {
            throw new Error('Missing required fields: customer_name, identity_number, and contact_email are required');
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(customer.contact_email)) {
            throw new Error('Invalid email format for contact_email');
        }

        const { data, error } = await supabase
            .from('customers')
            .insert(customer)
            .select()
            .single();

        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error adding customer:', error);
        throw error;
    }
}

module.exports = {
    getCustomers,
    createCustomer
}