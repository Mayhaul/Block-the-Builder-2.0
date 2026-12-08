import express from 'express';
import mongoose from 'mongoose';
import GenerationJob from '../models/generation.model.js';

const router = express.Router();

const requireAuth = (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: 'Not logged in.' });
        return false;
    }
    return true;
};

router.post('/', (req, res) => {
    if (!requireAuth(req, res)) return;

    // The route contract is in place, but no generation worker/microservice is connected yet.
    return res.status(503).json({
        success: false,
        message: 'Structure generation is not connected yet. Your project and specification have been saved.'
    });
});

router.get('/:jobId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!mongoose.Types.ObjectId.isValid(req.params.jobId)) {
        return res.status(400).json({ success: false, message: 'Invalid generation job ID.' });
    }

    try {
        const job = await GenerationJob.findOne({
            _id: req.params.jobId,
            userId: req.user._id
        }).lean();

        if (!job) return res.status(404).json({ success: false, message: 'Generation job not found.' });
        return res.status(200).json({ success: true, job });
    } catch (error) {
        next(error);
    }
});

export default router;
