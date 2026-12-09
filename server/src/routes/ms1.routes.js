import express from 'express';
import mongoose from 'mongoose';
import Project from '../models/project.model.js';
import Message from '../models/message.model.js';

const router = express.Router();

const requireInternalAuth = (req, res, next) => {
    const serviceKey = process.env.INTERNAL_SERVICE_API_KEY;

    if (!serviceKey) {
        return res.status(500).json({
            success: false,
            message: 'Internal service authentication is not configured.'
        });
    }

    if (req.headers['x-internal-api-key'] !== serviceKey) {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized service request.'
        });
    }

    next();
};

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

// Fetch the persisted conversation messages for the Chat Microservice.
router.get('/conversations/:projectId', async (req, res, next) => {
    if (!validId(req.params.projectId)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid project ID.'
        });
    }

    try {
        const project = await Project.findOne({
            _id: req.params.projectId,
            isDeleted: { $ne: true }
        })
            .select('_id userId')
            .lean();

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found.'
            });
        }

        const messages = await Message.find({
            projectId: project._id,
            userId: project.userId
        })
            .sort({ createdAt: 1, _id: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            projectId: project._id,
            messages
        });
    } catch (error) {
        next(error);
    }
});

// Route to append AI message into mongoDB.

export default router;
