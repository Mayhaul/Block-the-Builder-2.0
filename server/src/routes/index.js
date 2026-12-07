import express from 'express';
import home from './home.routes.js';
import chat from './chat.routes.js';
import project from './project.routes.js';
// Router object.
const router = express.Router();

// take the common URL out and divide the rest into modules.
router.use('/api', home);
router.use('/api/chat', chat);
router.use('/api/project', project);


export default router;