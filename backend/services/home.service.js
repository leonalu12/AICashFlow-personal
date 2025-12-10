const { supabase } = require('../config/supabase');

// Get notification data including pending/overdue payments and financial summary
const getNotificationData = async (organizationId) => {
    try {
        // Get pending payments (all unpaid payments)
        const { data: pendingPayments, error: pendingError } = await supabase
            .from('payment_terms')
            .select(`
                *,
                contracts(
                    contract_number,
                    title,
                    customers(customer_name)
                )
            `)
            .eq('organization_id', organizationId)
            .neq('status', 'PAID')
            .order('due_date', { ascending: true });

        if (pendingError) throw pendingError;

        // Get overdue payments
        const today = new Date().toISOString().split('T')[0];
        const { data: overduePayments, error: overdueError } = await supabase
            .from('payment_terms')
            .select(`
                *,
                contracts(
                    contract_number,
                    title,
                    customers(customer_name)
                )
            `)
            .eq('organization_id', organizationId)
            .neq('status', 'PAID')
            .lt('due_date', today)
            .order('due_date', { ascending: true });

        if (overdueError) throw overdueError;

        // Get organization cash balance
        const { data: orgData, error: orgError } = await supabase
            .from('organizations')
            .select('base_cash_balance, min_safe_balance')
            .eq('id', organizationId)
            .single();

        if (orgError) throw orgError;

        // Calculate summary statistics
        const totalPending = pendingPayments?.reduce((sum, payment) =>
            sum + (parseFloat(payment.amount) || 0), 0) || 0;

        const totalOverdue = overduePayments?.reduce((sum, payment) =>
            sum + (parseFloat(payment.amount) || 0), 0) || 0;

        return {
            pendingPayments,
            overduePayments,
            cashBalance: orgData?.base_cash_balance || 0,
            minSafeBalance: orgData?.min_safe_balance || 0,
            totalPending,
            totalOverdue,
            pendingCount: pendingPayments?.length || 0,
            overdueCount: overduePayments?.length || 0
        };
    } catch (error) {
        throw new Error(error.message);
    }
};

// Get all payment terms grouped by due_date for calendar display
const getCalendarData = async (organizationId, startDate, endDate) => {
    try {
        let query = supabase
            .from('payment_terms')
            .select(`
                id,
                due_date,
                amount,
                status,
                direction,
                stage_name,
                contracts(
                    contract_number,
                    title,
                    customers(customer_name)
                )
            `)
            .eq('organization_id', organizationId)
            .neq('status', 'PAID')
            .not('due_date', 'is', null)
            .order('due_date', { ascending: true });

        // Add date range filters if provided
        if (startDate) {
            query = query.gte('due_date', startDate);
        }
        if (endDate) {
            query = query.lte('due_date', endDate);
        }

        const { data, error } = await query;

        if (error) throw error;

        // Group payments by date
        const groupedByDate = {};
        data?.forEach(payment => {
            const date = payment.due_date;
            if (!groupedByDate[date]) {
                groupedByDate[date] = [];
            }
            groupedByDate[date].push(payment);
        });

        return groupedByDate;
    } catch (error) {
        throw new Error(error.message);
    }
};

// Get payment details for a specific date
const getPaymentsByDate = async (organizationId, date) => {
    try {
        const { data, error } = await supabase
            .from('payment_terms')
            .select(`
                *,
                contracts(
                    id,
                    contract_number,
                    title,
                    direction,
                    cashflow_type,
                    total_amount,
                    customers(
                        id,
                        customer_name,
                        contact_person,
                        contact_email
                    ),
                    projects(
                        id,
                        project_name
                    )
                ),
                payment_policies(
                    name,
                    policy_type,
                    days_value
                )
            `)
            .eq('organization_id', organizationId)
            .eq('due_date', date)
            .order('amount', { ascending: false });

        if (error) throw error;

        return data || [];
    } catch (error) {
        throw new Error(error.message);
    }
};

module.exports = {
    getNotificationData,
    getCalendarData,
    getPaymentsByDate
};
