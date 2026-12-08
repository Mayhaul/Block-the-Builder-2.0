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

// Each project owns one chat, identified by Project._id.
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
            projectId: project._id,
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


// upload the messages.
router.post('/messages', async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Not logged in'
            });
        }
        
        console.log(req.body);

        const { projectId, content } = req.body;

        if (!projectId || !content?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Project ID and content are required'
            });
        }

        // Verify project ownership. LATER TURN INTO AUTH MIDDLEWARE.
        const project = await Project.findOne({
            _id: projectId,
            userId: req.user._id
        });

        if (!project) {
            return res.status(404).json({
                success: false,
                message: 'Project not found'
            });
        }

        // Persist user message
        const message = await Message.create({
            projectId: project._id,
            userId: req.user._id,
            role: 'user',
            content: content.trim()
        });

        return res.status(201).json({
            success: true,
            message
        });

    } catch (err) {
        next(err);
    }
});

export default router;
