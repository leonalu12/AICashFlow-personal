const { getProjects, createProject } = require('../services/projects.services');

const getProjectsController = async (req, res) => {
    try {
        // Use organization_id from authenticated user (set by auth middleware)
        const orgId = req.auth?.orgId;
        if (!orgId) {
            return res.status(403).json({ error: 'No organization associated with user' });
        }
        const projects = await getProjects(orgId);
        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const createProjectController = async (req, res) => {
    try {
        // Use organization_id from authenticated user (set by auth middleware)
        const orgId = req.auth?.orgId;
        if (!orgId) {
            return res.status(403).json({ error: 'No organization associated with user' });
        }
        const project = await createProject({
            ...req.body,
            organization_id: orgId  // Always use the authenticated user's org
        });
        res.status(201).json(project);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getProjectsController,
    createProjectController
};
