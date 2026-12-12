import express from 'express';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import axios from 'axios';
import Project from '../models/project.model.js';
import Message from '../models/message.model.js';
import BuildSpecification from '../models/specs.model.js';
import GenerationJob from '../models/generation.model.js';

const router = express.Router();

const requireAuth = (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: 'Not logged in.' });
        return false;
    }
    return true;
};

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

router.post('/', async (req, res, next) => {
    if (!requireAuth(req, res)) return;

    const { projectId } = req.body;
    if (!validId(projectId)) {
        return res.status(400).json({ success: false, message: 'A valid project ID is required.' });
    }

    let job;
    try {
        const project = await Project.findOne({
            _id: projectId,
            userId: req.user._id,
            isDeleted: { $ne: true }
        });
        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });

        const specification = await BuildSpecification.findOne({ projectId: project._id }).sort({ version: -1 });
        if (!specification) {
            return res.status(400).json({ success: false, message: 'Create a specification before approving generation.' });
        }

        // The server-side saved specification is authoritative. Do not trust a client copy.
        const latestAssistantMessage = await Message.findOne({
            projectId: project._id,
            userId: req.user._id,
            role: 'assistant'
        }).sort({ createdAt: -1, _id: -1 }).lean();

        const llmResponse = latestAssistantMessage?.llmResponse || {};
        const blueprint = llmResponse.blueprint;
        if (!blueprint || typeof blueprint !== 'object' || Array.isArray(blueprint)) {
            return res.status(400).json({
                success: false,
                message: 'The assistant has not produced a generation-ready component blueprint. Ask the chat assistant to prepare the blueprint first.'
            });
        }

        if (!Array.isArray(specification.components) || specification.components.length === 0) {
            return res.status(400).json({ success: false, message: 'The specification must contain at least one component.' });
        }

        specification.status = 'approved';
        await specification.save();

        job = await GenerationJob.create({
            userId: req.user._id,
            projectId: project._id,
            specificationId: specification._id,
            workflowId: randomUUID(),
            status: 'processing',
            currentStage: 'geometry',
            startedAt: new Date(),
            stages: { geometry: { status: 'processing', startedAt: new Date(), attempts: 1 } }
        });
        project.latestGenerationId = job._id;
        await project.save();

        const chatServiceUrl = (process.env.CHAT_SERVICE_URL || 'http://localhost:8001').replace(/\/$/, '');
        const handoff = await axios.post(
            `${chatServiceUrl}/ms1/generate`,
            {
                projectId: project._id.toString(),
                specification: specification.toObject(),
                designContext: llmResponse.designContext || {},
                blueprint
            },
            { timeout: 240000 }
        );

        const result = handoff.data?.result;
        if (!result || typeof result !== 'object' || !result.plan) {
            throw new Error('Chat Service returned an invalid geometry planning response.');
        }

        job.spatialPlan = result.plan;
        job.evaluation = result.evaluation || null;
        job.retrievedPrimitiveIds = Array.isArray(result.retrieved_primitive_ids)
            ? result.retrieved_primitive_ids
            : [];
        job.stages.geometry.status = result.approved ? 'completed' : 'failed';
        job.stages.geometry.completedAt = new Date();

        if (result.approved) {
            // MS2 has completed spatial planning only. Schematic generation/upload remain pending.
            job.status = 'awaiting_generation';
            job.currentStage = 'generation';
        } else {
            job.status = 'failed';
            job.currentStage = 'geometry';
            job.error = {
                message: result.evaluation?.feedback || 'The spatial plan needs revision.',
                stage: 'geometry'
            };
        }

        await job.save();
        return res.status(200).json({ success: true, job });
    } catch (error) {
        if (job) {
            job.status = 'failed';
            job.error = {
                message: error.response?.data?.detail || error.response?.data?.message || error.message || 'Geometry planning failed.',
                stage: 'geometry'
            };
            job.stages.geometry.status = 'failed';
            job.stages.geometry.completedAt = new Date();
            await job.save().catch(() => {});
        }

        if (error.response) {
            return res.status(502).json({
                success: false,
                message: error.response.data?.detail || 'The Chat/Geometry service could not process the approved blueprint.',
                job: job || undefined
            });
        }
        if (error.request) {
            return res.status(502).json({
                success: false,
                message: 'Could not reach the Chat Microservice. Check CHAT_SERVICE_URL and service availability.',
                job: job || undefined
            });
        }
        next(error);
    }
});

router.get('/:jobId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.jobId)) {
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
