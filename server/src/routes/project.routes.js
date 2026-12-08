import express from 'express'
const router = express.Router();
import Project from '../models/project.model.js';
import GenerationJob from '../models/generation.model.js';

// get projects.
router.get('/', async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Not logged in'
            });
        }

        // Pagination
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
        const skip = (page - 1) * limit;

        // Only fetch the logged-in user's active projects
        const filter = {
            userId: req.user._id,
            isDeleted: false
        };

        // Fetch projects and count simultaneously
        const [projects, total] = await Promise.all([
            Project.find(filter)
                .populate({
                    path: 'latestGenerationId',
                    select: 'status artifact.minecraftVersion artifact.dimensions'
                })
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Project.countDocuments(filter)
        ]);

        // Format response
        const formattedProjects = projects.map(project => {
            const generation = project.latestGenerationId;

            return {
                _id: project._id,
                name: project.name,
                description: project.description,
                thumbnailUrl: project.thumbnailUrl,
                visibility: project.visibility,
                tags: project.tags,

                latestGeneration: generation ? {
                    generationId: generation._id,
                    status: generation.status,
                    minecraftVersion: generation.artifact?.minecraftVersion,
                    dimensions: generation.artifact?.dimensions
                } : null,

                createdAt: project.createdAt,
                updatedAt: project.updatedAt
            };
        });

        return res.status(200).json({
            success: true,
            projects: formattedProjects,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        next(error);
    }
});

router.post('/', async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Not logged in'
            });
        }

        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Project name is required and must be 100 characters or fewer.'
            });
        }

        const project = await Project.create({
            userId: req.user._id,
            name
        });

        res.status(201).json({
            success: true,
            project
        });

    } catch (error) {
        next(error);
    }
});

router.get('/:projectId', (req,res)=>{
    res.send("fetch project details");
});

router.post('/:projectId', (req,res)=>{
    res.send("Delete project");
})

router.get('/:projectId/download', (req,res)=>{
    res.send("lets you download the project");
});

router.post('/:projectId/regenerate', (req,res)=>{
    res.send("Regenerate existing project");
});

export default router;