import express from 'express';
import Project from '../models/project.model.js';
import Message from '../models/message.model.js';

const router = express.Router();

const requireAuth = (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: 'Not logged in' });
        return false;
    }
    return true;
};

// Each project is one conversation. The Project _id is the conversation ID.
router.get('/conversations', async (req, res, next) => {
    if (!requireAuth(req, res)) return;

    try {
        const projects = await Project.find({
            userId: req.user._id,
            isDeleted: false
        })
            .select('_id name updatedAt createdAt')
            .sort({ updatedAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            conversations: projects.map(project => ({
                id: project._id,
                projectId: project._id,
                title: project.name,
                createdAt: project.createdAt,
                updatedAt: project.updatedAt
            }))
        });
    } catch (error) {
        next(error);
    }
});

// Load the project's full persisted chat history.
router.get('/conversations/:id', async (req, res, next) => {
    if (!requireAuth(req, res)) return;

    try {
        const project = await Project.findOne({
            _id: req.params.id,
            userId: req.user._id,
            isDeleted: false
        }).lean();

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        const messages = await Message.find({
            conversationId: project._id,
            userId: req.user._id
        })
            .sort({ createdAt: 1, _id: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            conversation: {
                id: project._id,
                projectId: project._id,
                title: project.name,
                createdAt: project.createdAt,
                updatedAt: project.updatedAt
            },
            messages
        });
    } catch (error) {
        next(error);
    }
});

export default router;
