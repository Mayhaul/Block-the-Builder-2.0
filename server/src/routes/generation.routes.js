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

        if (!Array.isArray(specification.components) || specification.components.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Add at least one component to the specification before approving generation.'
            });
        }

        // A semantic blueprint is preferred when the chat model has already prepared one.
        // The specification editor is also an explicit, user-approved source of components,
        // so do not block generation just because the latest chat turn has blueprint: null.
        const savedBlueprint = llmResponse.blueprint;
        const savedBlueprintComponents = Array.isArray(savedBlueprint?.components)
            ? savedBlueprint.components
            : [];
        // The specification editor stores component labels as strings, but MS1/MS2
        // require every blueprint component to be a structured object. Preserve any
        // matching semantic blueprint object and normalize unmatched editor labels.
        const usedComponentIds = new Set();
        const toComponentId = (name) => {
            const base = name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || 'component';
            let candidate = base;
            let suffix = 2;
            while (usedComponentIds.has(candidate)) {
                candidate = `${base}-${suffix++}`;
            }
            usedComponentIds.add(candidate);
            return candidate;
        };

        const approvedComponents = specification.components.map((component, index) => {
            const name = String(
                typeof component === 'string'
                    ? component
                    : component?.component_name || component?.name || component?.title || ''
            ).trim();

            if (!name) {
                throw new Error(`Approved specification component ${index + 1} has no name.`);
            }

            const matchingBlueprintComponent = savedBlueprintComponents.find((item) => {
                const candidate = typeof item === 'string'
                    ? item
                    : item?.component_name || item?.name || item?.title || item?.type;
                return String(candidate || '').trim().toLowerCase() === name.toLowerCase();
            });

            const source = matchingBlueprintComponent &&
                typeof matchingBlueprintComponent === 'object' &&
                !Array.isArray(matchingBlueprintComponent)
                ? matchingBlueprintComponent
                : typeof component === 'object' && component !== null && !Array.isArray(component)
                    ? component
                    : {};

            const componentId = String(
                source.component_id || source.id || toComponentId(name)
            ).trim();
            if (!componentId || usedComponentIds.has(componentId)) {
                throw new Error(`Approved specification component "${name}" has a missing or duplicate component ID.`);
            }
            usedComponentIds.add(componentId);

            return {
                component_id: componentId,
                component_name: name,
                description: String(
                    source.description ||
                    source.purpose ||
                    `${name} forming part of the ${specification.name || specification.type || 'structure'}.`
                ),
                geometry: String(
                    source.geometry ||
                    source.shape ||
                    `Build the ${name} as a distinct architectural component, preserving its recognizable shape and its relationship to the overall structure.`
                ),
                dimensions: source.dimensions && typeof source.dimensions === 'object' && !Array.isArray(source.dimensions)
                    ? source.dimensions
                    : {},
                aliases: Array.isArray(source.aliases) ? source.aliases : [],
                anchors: source.anchors && typeof source.anchors === 'object' && !Array.isArray(source.anchors)
                    ? source.anchors
                    : {},
                dependencies: Array.isArray(source.dependencies) ? source.dependencies : [],
                constraints: Array.isArray(source.constraints) ? source.constraints : []
            };
        });

        const blueprint = (
            savedBlueprint &&
            typeof savedBlueprint === 'object' &&
            !Array.isArray(savedBlueprint)
        ) ? { ...savedBlueprint, components: approvedComponents } : {
            name: specification.name || specification.type || 'Minecraft structure',
            description: [
                specification.style,
                specification.type,
                specification.instructions
            ].filter(Boolean).join(' '),
            components: approvedComponents
        };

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
                jobId: job._id.toString(),
                specification: specification.toObject(),
                designContext: llmResponse.designContext || {
                    designSummary: specification.instructions || `${specification.style || 'Custom'} ${specification.type || 'Minecraft structure'}`,
                    confirmedRequirements: [],
                    constraints: []
                },
                blueprint
            },
            { timeout: 780000, headers: process.env.INTERNAL_SERVICE_KEY ? { 'x-internal-service-key': process.env.INTERNAL_SERVICE_KEY } : {} }
        );

        const result = handoff.data?.result;
        if (!result || typeof result !== 'object' || !result.plan || !result.artifact) {
            throw new Error('Chat Service returned an invalid geometry planning response.');
        }

        job.spatialPlan = result.plan;
        job.evaluation = null;
        job.artifact = { ...(job.artifact?.toObject?.() || job.artifact || {}), ...result.artifact };
        job.retrievedPrimitiveIds = Array.isArray(result.retrieved_primitive_ids)
            ? result.retrieved_primitive_ids
            : [];
        job.stages.geometry.status = 'completed';
        job.stages.geometry.completedAt = new Date();

        job.stages.generation.status = 'completed';
        job.stages.generation.completedAt = new Date();
        job.stages.upload.status = 'completed';
        job.stages.upload.completedAt = new Date();
        job.status = 'completed';
        job.currentStage = 'completed';
        job.completedAt = new Date();

        await job.save();
        return res.status(200).json({ success: true, job });
    } catch (error) {
        if (job) {
            job.status = 'failed';
            job.error = {
                message: error.response?.data?.detail || error.response?.data?.message || error.message || 'Generation pipeline failed.',
                stage: job.currentStage || 'geometry'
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
