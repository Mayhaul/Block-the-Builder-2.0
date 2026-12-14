import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import axios from 'axios';
import GenerationJob from '../models/generation.model.js';

const router = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, callback) => {
        const validName = typeof file.originalname === 'string' && file.originalname.toLowerCase().endsWith('.schem');
        const validMime = ['application/octet-stream', 'application/x-schematic', 'application/vnd.schematic'].includes(file.mimetype);
        callback(validName && validMime ? null : new Error('Only .schem schematic files are accepted.'), validName && validMime);
    }
});

const requireInternalService = (req, res, next) => {
    const expected = process.env.INTERNAL_SERVICE_KEY;
    const supplied = req.get('x-internal-service-key');
    if (!expected || !supplied) return res.status(503).json({ success: false, message: 'Internal upload authentication is not configured.' });
    const a = Buffer.from(expected);
    const b = Buffer.from(supplied);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ success: false, message: 'Unauthorized internal service request.' });
    }
    next();
};

const receiveSchematic = (req, res, next) => upload.single('file')(req, res, (error) => {
    if (error) {
        error.status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        return next(error);
    }
    next();
});

const cloudinarySignature = (params, secret) => {
    const payload = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
    return crypto.createHash('sha1').update(payload + secret).digest('hex');
};

router.post('/schematic', requireInternalService, receiveSchematic, async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'A schematic file is required.' });
        const { jobId, projectId } = req.body;
        if (!jobId || !projectId) return res.status(400).json({ success: false, message: 'jobId and projectId are required.' });

        let uploadMetadata = {};
        if (req.body.metadata) {
            try {
                uploadMetadata = JSON.parse(req.body.metadata);
            } catch {
                return res.status(400).json({ success: false, message: 'Upload metadata must be valid JSON.' });
            }
        }

        const job = await GenerationJob.findOne({ _id: jobId, projectId });
        if (!job) return res.status(404).json({ success: false, message: 'Generation job not found.' });

        const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
        if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
            return res.status(503).json({ success: false, message: 'Cloudinary is not configured on Express.' });
        }

        const timestamp = Math.floor(Date.now() / 1000).toString();
        const folder = 'block-the-builder/schematics';
        const publicId = `btb-${projectId}-${jobId}.schem`;
        const params = { folder, public_id: publicId, timestamp };
        const form = new FormData();
        form.append('file', new Blob([req.file.buffer], { type: 'application/octet-stream' }), req.file.originalname);
        form.append('api_key', CLOUDINARY_API_KEY);
        form.append('timestamp', timestamp);
        form.append('folder', folder);
        form.append('public_id', publicId);
        form.append('signature', cloudinarySignature(params, CLOUDINARY_API_SECRET));

        const response = await axios.post(
            `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/raw/upload`,
            form,
            { timeout: 90000, maxBodyLength: Infinity, maxContentLength: Infinity }
        );

        const artifact = {
            storageKey: response.data.public_id,
            publicId: response.data.public_id,
            secureUrl: response.data.secure_url,
            filename: req.file.originalname,
            fileType: 'schem',
            fileSize: response.data.bytes || req.file.size,
            format: response.data.format || 'schem',
            structureName: uploadMetadata.structureName || undefined,
            structureDescription: uploadMetadata.structureDescription || undefined,
            dimensions: uploadMetadata.generationSettings?.dimensions || undefined,
            minecraftVersion: uploadMetadata.generationSettings?.minecraftVersion || undefined
        };
        job.artifact = { ...(job.artifact?.toObject?.() || job.artifact || {}), ...artifact };
        job.stages.upload.status = 'completed';
        job.stages.upload.completedAt = new Date();
        await job.save();

        return res.status(201).json({ success: true, projectId, jobId, artifact });
    } catch (error) {
        if (error.response?.data) {
            console.error('Cloudinary upload failed:', error.response.data);
            return res.status(502).json({ success: false, message: 'Cloudinary rejected the schematic upload.' });
        }
        next(error);
    }
});

export default router;
