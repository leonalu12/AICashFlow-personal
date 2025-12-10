const { getProjects, createProject } = require('../services/projects.services');

const getProjectsController = async (req, res) => {
    try {
        const { organization_id } = req.query;
        const projects = await getProjects(organization_id);
        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const createProjectController = async (req, res) => {
    try {
        const project = await createProject(req.body);
        res.status(201).json(project);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getProjectsController,
    createProjectController
};
