export const STRUCTURE_TYPES = ['Castle', 'House', 'Tower', 'Temple', 'Stadium', 'Bridge', 'Ship', 'Landmark', 'Building', 'Other'];
export const STYLES = ['Medieval', 'Modern', 'Fantasy', 'Rustic', 'Ancient', 'Gothic', 'Futuristic', 'Coastal', 'Other'];
export const COMPLEXITIES = ['Low', 'Medium', 'High', 'Extreme'];
export const MATERIAL_SUGGESTIONS = ['Stone Bricks', 'Cobblestone', 'Oak Wood', 'Spruce Planks', 'Sandstone', 'Glass', 'Quartz', 'Deepslate', 'Bricks', 'Concrete'];

export const emptySpec = () => ({
  name: '', type: 'Building', style: 'Medieval',
  dimensions: { width: 32, height: 24, length: 32 }, complexity: 'Medium',
  materials: [], components: [], instructions: '',
});

// Accepts whatever Express returns and coerces it into the shape the UI edits.
export function normalizeSpec(raw) {
  if (!raw) return null;
  const d = raw.dimensions || {};
  return {
    name: raw.name || raw.title || '',
    type: raw.type || 'Building',
    style: raw.style || 'Other',
    dimensions: { width: Number(d.width) || 0, height: Number(d.height) || 0, length: Number(d.length ?? d.depth) || 0 },
    complexity: raw.complexity || 'Medium',
    materials: Array.isArray(raw.materials) ? raw.materials : [],
    components: Array.isArray(raw.components) ? raw.components : [],
    instructions: raw.instructions || raw.additionalInstructions || '',
  };
}

export function validateSpec(spec) {
  const errors = {};
  if (!spec.name.trim()) errors.name = 'Give the structure a name.';
  ['width', 'height', 'length'].forEach((k) => {
    const v = Number(spec.dimensions[k]);
    if (!Number.isSafeInteger(v) || v < 1) errors[k] = 'Enter a positive whole number.';
    else if (k === 'height' && v > 384) errors[k] = 'Maximum height is 384 blocks (modern Minecraft Overworld build limit).';
  });
  if (spec.materials.length === 0) errors.materials = 'Add at least one material.';
  if (spec.components.length === 0) errors.components = 'Add at least one component.';
  return errors;
}

export const specsEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
