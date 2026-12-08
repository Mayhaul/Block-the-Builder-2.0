import mongoose from 'mongoose';

const buildSpecificationSchema = new mongoose.Schema({
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true
    },
    version: {
        type: Number,
        required: true,
        min: 1
    },
    name: { type: String, default: '' },
    type: { type: String, required: true, trim: true },
    style: { type: String, default: 'Other', trim: true },
    dimensions: {
        width: { type: Number, min: 0, default: 0 },
        height: { type: Number, min: 0, default: 0 },
        length: { type: Number, min: 0, default: 0 }
    },
    complexity: { type: String, default: 'Medium' },
    materials: { type: [String], default: [] },
    components: { type: [String], default: [] },
    instructions: { type: String, default: '' },
    status: {
        type: String,
        enum: ['draft', 'approved', 'superseded'],
        default: 'draft'
    }
}, { timestamps: true });

buildSpecificationSchema.index({ projectId: 1, version: 1 }, { unique: true });

const BuildSpecification = mongoose.model('BuildSpecification', buildSpecificationSchema);
export default BuildSpecification;
