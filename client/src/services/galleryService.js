import api from './api';
import { ENDPOINTS } from '../config/endpoints';
import curated from '../data/gallery';

// Expected (PLACEHOLDER) contract: { items: [{ id, title, description, category, dimensions, materials,
//   imageUrl, downloadUrl, featured, source: 'curated'|'community', author }] }
// The four original builds ship with the app (public/schematics) and are always available.
const norm = (g) => ({
  id: g.id, title: g.title, description: g.description || '', category: g.category || 'Other',
  dimensions: g.dimensions || null, materials: g.materials || [], imageUrl: g.imageUrl || g.img || null,
  downloadUrl: g.downloadUrl || g.file || null, featured: !!g.featured, source: g.source || 'community',
  author: g.author || '', isMock: !!g.isMock,
});

export const galleryService = {
  async list() {
    const bundled = curated.map(norm);
    try {
      const { data } = await api.get(ENDPOINTS.gallery.list);
      const remote = (data.items || data).map(norm);
      const ids = new Set(remote.map((r) => r.id));
      return [...bundled.filter((b) => !ids.has(b.id)), ...remote];
    } catch (err) {
      if (bundled.length) return bundled; // backend gallery unavailable: still show bundled builds
      throw err;
    }
  },
};
