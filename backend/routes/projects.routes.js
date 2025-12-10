const express = require('express');
const { getProjectsController,
    createProjectController } = require('../controllers/projects.controller');

const router = express.Router();

router.get('/', getProjectsController);
router.post('/', createProjectController);

module.exports = router;