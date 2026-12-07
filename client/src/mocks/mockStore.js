// SAMPLE DATA ONLY. Used when VITE_USE_MOCK_DATA=true so the UI can be developed
// without a backend. Everything here is flagged isMock and is labelled in the UI.
const day = 86400000;
const ago = (d) => new Date(Date.now() - d * day).toISOString();

export const mockDelay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

const spec = (over) => ({
  name: 'Sample Structure', type: 'Building', style: 'Medieval',
  dimensions: { width: 40, height: 30, length: 40 }, complexity: 'Medium',
  materials: ['Stone Bricks', 'Oak Planks'], components: ['Main hall'], instructions: '', ...over,
});

export const mockProjects = [
  { id: 'p-1', isMock: true, name: 'Medieval Castle', status: 'completed', createdAt: ago(2), conversationId: 'c-1', downloadUrl: null,
    specification: spec({ name: 'Medieval Castle', type: 'Castle', dimensions: { width: 100, height: 65, length: 80 }, complexity: 'High', materials: ['Stone Bricks', 'Oak Wood', 'Cobblestone'], components: ['Four defensive towers', 'Central courtyard', 'Main entrance', 'Connecting bridge'] }) },
  { id: 'p-2', isMock: true, name: 'Cozy Spruce Cabin', status: 'completed', createdAt: ago(6), conversationId: 'c-2', downloadUrl: null,
    specification: spec({ name: 'Cozy Spruce Cabin', type: 'House', style: 'Rustic', dimensions: { width: 18, height: 14, length: 14 }, complexity: 'Low', materials: ['Spruce Planks', 'Stone', 'Glass'], components: ['Stone chimney', 'Porch'] }) },
  { id: 'p-3', isMock: true, name: 'Sky Wizard Tower', status: 'failed', createdAt: ago(9), conversationId: null, downloadUrl: null,
    specification: spec({ name: 'Sky Wizard Tower', type: 'Tower', style: 'Fantasy', dimensions: { width: 24, height: 120, length: 24 }, complexity: 'Extreme', materials: ['Purpur Block', 'Amethyst'], components: ['Spiral staircase', 'Observatory'] }) },
  { id: 'p-4', isMock: true, name: 'Harbor Lighthouse', status: 'processing', createdAt: ago(0.2), conversationId: null, downloadUrl: null,
    specification: spec({ name: 'Harbor Lighthouse', type: 'Landmark', style: 'Coastal', dimensions: { width: 16, height: 60, length: 16 }, complexity: 'Medium', materials: ['White Concrete', 'Red Concrete'], components: ['Lamp room', 'Keeper cottage'] }) },
  { id: 'p-5', isMock: true, name: 'Draft: Modern Villa', status: 'draft', createdAt: ago(1), conversationId: null, downloadUrl: null,
    specification: spec({ name: 'Modern Villa', type: 'House', style: 'Modern', dimensions: { width: 50, height: 20, length: 36 }, complexity: 'High', materials: ['Quartz', 'Glass', 'Concrete'], components: ['Infinity pool', 'Garage'] }) },
];

export const mockConversations = [
  { id: 'c-1', isMock: true, title: 'Medieval castle with four towers', updatedAt: ago(2), messages: [
    { id: 'm-1', role: 'user', content: 'Build a medieval castle with four towers and a courtyard.', createdAt: ago(2), status: 'sent' },
    { id: 'm-2', role: 'assistant', isMock: true, createdAt: ago(2), status: 'sent',
      content: "**Sample reply (mock data).** I'll design a medieval castle with four defensive towers and a central courtyard.\n\n- Stone brick walls with cobblestone detailing\n- A drawbridge entrance\n- Crenellated tower tops" },
  ], specification: mockProjects[0].specification },
  { id: 'c-2', isMock: true, title: 'Small cabin in the woods', updatedAt: ago(6), messages: [
    { id: 'm-3', role: 'user', content: 'A small cozy cabin with a stone chimney.', createdAt: ago(6), status: 'sent' },
    { id: 'm-4', role: 'assistant', isMock: true, createdAt: ago(6), status: 'sent', content: '**Sample reply (mock data).** A spruce cabin with a stone chimney and a small porch.' },
  ], specification: mockProjects[1].specification },
];

export const mockGallery = [
  { id: 'g-m1', isMock: true, source: 'community', title: 'Elven Treetop City', category: 'Fantasy', author: 'sample_user', description: 'Linked platforms and lantern-lit homes built into giant oaks.', dimensions: { width: 140, height: 90, length: 140 }, materials: ['Dark Oak', 'Leaves', 'Lanterns'] },
  { id: 'g-m2', isMock: true, source: 'community', title: 'Neon Skyscraper', category: 'Modern', author: 'sample_user', description: 'A glass tower with a stepped crown and illuminated floors.', dimensions: { width: 32, height: 160, length: 32 }, materials: ['Glass', 'Quartz', 'Sea Lanterns'] },
  { id: 'g-m3', isMock: true, source: 'community', title: 'Dwarven Mine Entrance', category: 'Medieval', author: 'sample_user', description: 'A carved mountain gate with rail tracks leading into the dark.', dimensions: { width: 48, height: 40, length: 36 }, materials: ['Deepslate', 'Stone Bricks', 'Iron Bars'] },
  { id: 'g-m4', isMock: true, source: 'community', title: 'Floating Garden Island', category: 'Nature', author: 'sample_user', description: 'A sky island with waterfalls, flowers and a tiny shrine.', dimensions: { width: 60, height: 45, length: 60 }, materials: ['Grass', 'Moss', 'Cherry Wood'] },
];
