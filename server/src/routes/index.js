import express from 'express';
import home from './home.routes.js';
import chat from './chat.routes.js';
import project from './project.routes.js';
import auth from './auth.routes.js';
import generation from './generation.routes.js';
import gallery from './gallery.routes.js';
import ms1 from './ms1.routes.js';
import uploads from './upload.routes.js';

const router = express.Router();

router.use('/api', home);
router.use('/api/chat', chat);
router.use('/api/projects', project);
router.use('/api/auth', auth);
router.use('/api/generation/jobs', generation);
router.use('/api/gallery', gallery);
router.use('/internal/ms1', ms1);
router.use('/internal/uploads', uploads);

export default router;
