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
};

// ✅ 新增：按 orgId 过滤 customers
const getCustomersByOrgId = async (orgId) => {
    try {
        if (!orgId) throw new Error('Missing orgId');

        const { data, error } = await supabase
            .from('customers')
            .select('*')
            .eq('organization_id', orgId); // ⚠️ 如果你表里叫 org_id，就改成 'org_id'

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching customer list by org:', error);
        throw error;
    }
};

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

        if (error) {
            // Handle unique constraint violation (duplicate identity_number)
            if (error.code === '23505') {
                if (error.message && error.message.includes('identity_number')) {
                    throw new Error(`A customer with Registration/Tax ID "${customer.identity_number}" already exists. Please use a different ID.`);
                }
                throw new Error('A customer with this information already exists. Please check the Registration/Tax ID.');
            }
            throw error;
        }
        return data;
    } catch (error) {
        console.error('Error adding customer:', error);
        throw error;
    }
};

const getCustomerBehavior = async (id, orgId) => {
    try {
        const { data, error } = await supabase
            .from('view_customer_behavior_stats')
            .select('*')
            .eq('customer_id', id)
            .eq('organization_id', orgId)
            .maybeSingle();

        if (error) throw error;
        return data;
    } catch (err) {
        const { data, error } = await supabase
            .from('view_customer_behavior_stats')
            .select('*')
            .eq('customer_id', id)
            .eq('organization_id', orgId)
            .maybeSingle();

        if (error) {
            throw new Error(`Database error: ${error.message}`);
        }

        return data;
    }
};

module.exports = {
    getCustomers,
    getCustomersByOrgId, // ✅ 记得导出
    createCustomer,
    getCustomerBehavior
};
