import express from 'express';

const router = express.Router();

// Curated gallery entries are currently bundled with the frontend.
// This endpoint is ready for community/public gallery records later.
router.get('/', (req, res) => {
    return res.status(200).json({ success: true, items: [] });
});

export default router;
