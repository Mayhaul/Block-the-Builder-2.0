import express from 'express';
import home from './home.routes.js';
import chat from './chat.routes.js'
// Router object.
const router = express.Router();

// take the common URL out and divide the rest into modules.
router.use('/', home);
router.use('/chat', chat)

export default router;