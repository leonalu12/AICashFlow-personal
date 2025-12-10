const { supabase } = require('../config/supabase');

const getProjects = async (organizationId) => {
    try {
        // Use Supabase relationship query to join contracts
        let query = supabase
            .from('projects')
            .select(`
                *,
                contracts (
                    id,
                    contract_number,
                    title,
                    direction,
                    cashflow_type,
                    total_amount,
                    total_paid,
                    customer_id,
                    signed_date,
                    expiration_date,
                    status,
                    created_at
                )
            `)
            .order('created_at', { ascending: false });

        // Filter by organization if provided
        if (organizationId) {
            query = query.eq('organization_id', organizationId);
        }

        const { data, error } = await query;
        if (error) throw error;

        // Calculate project statistics from contracts
        const projectsWithStats = data.map(project => ({
            ...project,
            total_contracts: project.contracts?.length || 0,
            total_revenue: project.contracts?.reduce((sum, contract) => {
                return sum + (parseFloat(contract.total_amount) || 0);
            }, 0) || 0,
            outstanding_amount: project.contracts?.reduce((sum, contract) => {
                const totalAmount = parseFloat(contract.total_amount) || 0;
                const totalPaid = parseFloat(contract.total_paid) || 0;
                return sum + (totalAmount - totalPaid);
            }, 0) || 0
        }));

        return projectsWithStats;
    } catch (error) {
        console.error('Error fetching projects:', error);
        throw error;
    }
}

const createProject = async (projectData) => {
    try {
        // Validate required fields
        if (!projectData.project_name) {
            throw new Error('Missing required field: project_name is required');
        }

        const { data, error } = await supabase
            .from('projects')
            .insert({
                project_name: projectData.project_name,
                organization_id: projectData.organization_id || null
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error creating project:', error);
        throw error;
    }
}

module.exports = {
    getProjects,
    createProject
}