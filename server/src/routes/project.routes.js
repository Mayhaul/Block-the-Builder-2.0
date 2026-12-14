import express from 'express';
import mongoose from 'mongoose';
import Project from '../models/project.model.js';
import BuildSpecification from '../models/specs.model.js';
import GenerationJob from '../models/generation.model.js';

const router = express.Router();
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

const requireAuth = (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: 'Not logged in.' });
        return false;
    }
    return true;
};

const projectDTO = (project, specification = null, latestGeneration = null) => ({
    _id: project._id,
    id: project._id,
    projectId: project._id,
    name: project.name,
    description: project.description,
    thumbnailUrl: project.thumbnailUrl,
    visibility: project.visibility,
    tags: project.tags,
    specification,
    latestGeneration: latestGeneration ? {
        id: latestGeneration._id,
        generationId: latestGeneration._id,
        status: latestGeneration.status,
        currentStage: latestGeneration.currentStage,
        dimensions: latestGeneration.artifact?.dimensions || specification?.dimensions || null,
        minecraftVersion: latestGeneration.artifact?.minecraftVersion || null,
        downloadUrl: latestGeneration.artifact?.secureUrl || null,
        fileName: latestGeneration.artifact?.filename || null,
        fileSize: latestGeneration.artifact?.fileSize || null
    } : null,
    status: latestGeneration?.status || 'draft',
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
});

router.get('/', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
        const filter = { userId: req.user._id, isDeleted: { $ne: true } };
        const [projects, total] = await Promise.all([
            Project.find(filter)
                .populate({ path: 'latestGenerationId', select: 'status currentStage artifact' })
                .sort({ updatedAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Project.countDocuments(filter)
        ]);

        const formatted = await Promise.all(projects.map(async (project) => {
            const specification = await BuildSpecification.findOne({ projectId: project._id }).sort({ version: -1 }).lean();
            return projectDTO(project, specification, project.latestGenerationId);
        }));

        return res.status(200).json({
            success: true,
            projects: formatted,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        next(error);
    }
});

router.post('/', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 100) {
            return res.status(400).json({ success: false, message: 'Project name is required and must be 100 characters or fewer.' });
        }

        const project = await Project.create({ userId: req.user._id, name });
        return res.status(201).json({ success: true, project: projectDTO(project) });
    } catch (error) {
        next(error);
    }
});

router.get('/:projectId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' });

    try {
        const project = await Project.findOne({
            _id: req.params.projectId,
            userId: req.user._id,
            isDeleted: { $ne: true }
        }).populate({ path: 'latestGenerationId', select: 'status currentStage artifact' }).lean();

        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });

        const [specification, latestGeneration] = await Promise.all([
            BuildSpecification.findOne({ projectId: project._id }).sort({ version: -1 }).lean(),
            project.latestGenerationId
                ? Promise.resolve(project.latestGenerationId)
                : GenerationJob.findOne({ projectId: project._id, userId: req.user._id }).sort({ createdAt: -1 }).lean()
        ]);

        return res.status(200).json({ success: true, project: projectDTO(project, specification, latestGeneration) });
    } catch (error) {
        next(error);
    }
});

router.delete('/:projectId', async (req, res, next) => {
    if (!requireAuth(req, res)) return;
    if (!validId(req.params.projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    try {
        const project = await Project.findOneAndUpdate(
            { _id: req.params.projectId, userId: req.user._id, isDeleted: { $ne: true } },
            { $set: { isDeleted: true } },
            { new: true }
        );
        if (!project) return res.status(404).json({ success: false, message: 'Project not found.' });
        return res.status(200).json({ success: true, message: 'Project deleted.' });
    } catch (error) {
        next(error);
    }
});

// Project DTOs expose the persisted Cloudinary download URL. Regeneration remains deferred.
router.get('/:projectId/download', (req, res) => res.status(501).json({ success: false, message: 'Downloads are not implemented yet.' }));
router.post('/:projectId/regenerate', (req, res) => res.status(501).json({ success: false, message: 'Regeneration is not implemented yet.' }));

export default router;
