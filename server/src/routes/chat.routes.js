import express from 'express';
import mongoose from 'mongoose';
import Project from '../models/project.model.js';
import Message from '../models/message.model.js';
import BuildSpecification from '../models/specs.model.js';
import GenerationJob from '../models/generation.model.js';
import axios from 'axios';

const router = express.Router();

const requireAuth = (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: 'Not logged in.' });
        return false;
    }
    return true;
};

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

const conversationDTO = (project) => ({
    id: project._id,
    projectId: project._id,
    title: project.name,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
});

// A project is the single source of identity for its chat.
router.get('/conversations', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    try {
        const projects = await Project.find({ userId: req.user._id, isDeleted: { $ne: true } })
            .select('_id name createdAt updatedAt')
            .sort({ updatedAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            conversations: projects.map(conversationDTO)
        });
    } catch (error) {
        next(error);
    }
});

router.get('/conversations/:projectId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.projectId)) {
        return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }

    try {
        const project = await Project.findOne({
            _id: req.params.projectId,
            userId: req.user._id,
            isDeleted: { $ne: true }
        }).lean();

        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });

        const [messages, specification, job] = await Promise.all([
            Message.find({ projectId: project._id, userId: req.user._id })
                .sort({ createdAt: 1, _id: 1 })
                .lean(),
            BuildSpecification.findOne({ projectId: project._id })
                .sort({ version: -1 })
                .lean(),
            GenerationJob.findOne({ projectId: project._id, userId: req.user._id })
                .sort({ createdAt: -1 })
                .lean()
        ]);

        return res.status(200).json({
            success: true,
            conversation: conversationDTO(project),
            messages,
            specification,
            job
        });
    } catch (error) {
        next(error);
    }
});

// Save a user's chat message and request an AI response from the Chat Microservice.
router.post('/messages', async (req, res, next) => {
    if (!requireAuth(req, res)) return;

    try {
        const { projectId, content } = req.body;
        const messageContent = typeof content === 'string' ? content.trim() : '';

        if (projectId && !validId(projectId)) {
            return res.status(400).json({ success: false, message: 'Invalid project ID.' });
        }
        if (!messageContent || messageContent.length > 10000) {
            return res.status(400).json({ success: false, message: 'Message is required and must be 10,000 characters or fewer.' });
        }

        let project;
        if (projectId) {
            project = await Project.findOne({
                _id: projectId,
                userId: req.user._id,
                isDeleted: { $ne: true }
            });
            if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });
        } else {
            project = await Project.create({
                userId: req.user._id,
                name: messageContent.slice(0, 80) || 'Untitled build'
            });
        }

        const userMessage = await Message.create({
            projectId: project._id,
            userId: req.user._id,
            role: 'user',
            content: messageContent
        });

        project.updatedAt = new Date();
        await project.save();

        const chatServiceUrl = (process.env.CHAT_SERVICE_URL || 'http://localhost:8001').replace(/\/$/, '');

        const msResponse = await axios.post(
            `${chatServiceUrl}/ms1/chat/${project._id}`,
            {
                projectId: project._id.toString(),
                messageId: userMessage._id.toString(),
                content: messageContent
            },
            { timeout: 90000, headers: process.env.INTERNAL_SERVICE_KEY ? { 'x-internal-service-key': process.env.INTERNAL_SERVICE_KEY } : {} }
        );

        return res.status(201).json({
            success: true,
            conversation: conversationDTO(project),
            userMessage,
            assistantMessage: msResponse.data.assistantMessage,
            llmResponse: msResponse.data.llmResponse,
            specification: msResponse.data.specification || null
        });
    } catch (error) {
        next(error);
    }
});

// Save the current editable specification. A changed specification creates a new version.
router.put('/conversations/:projectId/specification', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.projectId)) {
        return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }

    try {
        const project = await Project.findOne({
            _id: req.params.projectId,
            userId: req.user._id,
            isDeleted: { $ne: true }
        });
        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });

        const input = req.body.specification;
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
            return res.status(400).json({ success: false, message: 'A valid specification is required.' });
        }

        const dimensions = input.dimensions;
        if (!dimensions || typeof dimensions !== 'object' || Array.isArray(dimensions)) {
            return res.status(400).json({ success: false, message: 'Specification dimensions are required.' });
        }

        const dimensionKeys = ['width', 'height', 'length'];
        const invalidDimensions = Object.fromEntries(
            dimensionKeys
                .filter((key) => {
                    const value = dimensions[key];
                    return !Number.isSafeInteger(value) ||
                        value < 0 ||
                        (key === 'height' && value > 384);
                })
                .map((key) => [key, dimensions[key] ?? 'missing'])
        );

        if (Object.keys(invalidDimensions).length) {
            return res.status(400).json({
                success: false,
                message: 'Width and length must be non-negative safe integers. Height must be an integer from 0 to 384 blocks.',
                invalidDimensions
            });
        }

        const specificationData = {
            name: String(input.name || '').trim(),
            type: String(input.type || 'Building').trim(),
            style: String(input.style || 'Other').trim(),
            dimensions: {
                width: dimensions.width,
                height: dimensions.height,
                length: dimensions.length
            },
            complexity: String(input.complexity || 'Medium'),
            materials: Array.isArray(input.materials) ? input.materials.map(String) : [],
            components: Array.isArray(input.components) ? input.components.map((item) => typeof item === 'string' ? item : String(item.name || item.type || '')) : [],
            instructions: String(input.instructions || '')
        };

        let latest = await BuildSpecification.findOne({ projectId: project._id }).sort({ version: -1 });
        if (latest) {
            Object.assign(latest, specificationData);
            await latest.save();
        } else {
            latest = await BuildSpecification.create({
                projectId: project._id,
                version: 1,
                ...specificationData
            });
        }

        project.updatedAt = new Date();
        await project.save();

        return res.status(200).json({ success: true, specification: latest });
    } catch (error) {
        next(error);
    }
});

router.delete('/conversations/:projectId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.projectId)) {
        return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }
    try {
        const project = await Project.findOneAndUpdate(
            { _id: req.params.projectId, userId: req.user._id, isDeleted: { $ne: true } },
            { $set: { isDeleted: true } },
            { new: true }
        );
        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });
        return res.status(200).json({ success: true, message: 'Project chat deleted.' });
    } catch (error) {
        next(error);
    }
});

 
// Regeneration is intentionally deferred until the Chat Microservice is connected.
router.post('/regenerate', (req, res) => {
    return res.status(501).json({ success: false, message: 'Response regeneration is not implemented yet.' });
});

export default router;
