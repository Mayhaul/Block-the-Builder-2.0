import express from 'express'
const router = express.Router();
import Project from '../models/project.model.js';

// get projects.
router.get('/', async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Not logged in'
            });
        }

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 12));
        const skip = (page - 1) * limit;

        const filter = {
            userId: req.user._id,
            isDeleted: false
        };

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

        const formattedProjects = projects.map(project => ({
            _id: project._id,
            name: project.name,
            description: project.description,
            thumbnailUrl: project.thumbnailUrl,
            visibility: project.visibility,
            tags: project.tags,
            latestGeneration: project.latestGenerationId ? {
                generationId: project.latestGenerationId._id,
                status: project.latestGenerationId.status,
                minecraftVersion: project.latestGenerationId.artifact?.minecraftVersion,
                dimensions: project.latestGenerationId.artifact?.dimensions
            } : null,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
        }));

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
        console.error('Get projects error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to fetch projects'
        });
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