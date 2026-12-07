import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MessageSquareText, ClipboardEdit, Workflow, Download, FolderKanban, Images, Boxes, ArrowRight, Sparkles } from 'lucide-react';
import Button from '../components/ui/Button';
import InventoryOverlay from '../components/InventoryOverlay';
import ImageWithFallback from '../components/ImageWithFallback';
import PixelThumb from '../components/ui/PixelThumb';
import galleryItems from '../data/gallery';
import { chestOpenSound, chestCloseSound, safePlay } from '../utils/sounds';

const STEPS = [
  { icon: MessageSquareText, title: 'Describe it', text: 'Tell the AI what to build in plain language, then refine it with follow-up messages.' },
  { icon: ClipboardEdit, title: 'Review the blueprint', text: 'A structured specification appears: size, style, materials and parts. Edit anything before approving.' },
  { icon: Workflow, title: 'Watch it generate', text: 'Follow every pipeline stage, from geometry to cloud upload, as the backend reports it.' },
  { icon: Download, title: 'Download & paste', text: 'Grab the .schem file and paste it into your world with WorldEdit.' },
];

const FEATURES = [
  { icon: MessageSquareText, title: 'Conversational building', text: 'Multiple conversations, markdown replies and quick follow-ups to change a build.' },
  { icon: ClipboardEdit, title: 'Editable specifications', text: 'Name, style, dimensions, complexity, materials and components stay in your control.' },
  { icon: Workflow, title: 'Transparent pipeline', text: 'Pending, processing, completed and failed states for every stage. Nothing is faked.' },
  { icon: FolderKanban, title: 'Project management', text: 'Search, sort and filter your builds. Download, regenerate or continue a conversation.' },
  { icon: Images, title: 'Community gallery', text: 'Browse featured and community builds with dimensions and materials.' },
  { icon: Boxes, title: 'WorldEdit ready', text: 'Output is a standard .schem file, with an install guide for Fabric and WorldEdit.' },
];

export default function Home() {
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const openInventory = () => { setInventoryOpen(true); safePlay(chestOpenSound); };
  const closeInventory = () => { setInventoryOpen(false); safePlay(chestCloseSound); };

  return (
    <>
      {/* Hero */}
      <section className="dirt-bg-blur">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <ImageWithFallback src="/title-logo.png" alt="Block-the-Builder" imgStyle={{ maxWidth: 360, width: '80%' }}
              fallback={<h1 className="font-pixel text-4xl text-gold-soft" style={{ textShadow: '3px 3px 0 #3a2a00' }}>Block-the-Builder</h1>} />
            <p className="mt-2 font-pixel text-xl text-moss-light">2.0 · AI Structure Workstation</p>
            <p className="mt-5 max-w-md text-base leading-relaxed text-stone-light">
              Describe a Minecraft structure, approve the blueprint, and download a ready-to-paste schematic. Built for players who would rather design than place blocks one by one.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button variant="gold" to="/workspace/new" icon={Sparkles}>Start Building</Button>
              <Button to="/gallery" icon={Images}>Explore Gallery</Button>
            </div>
          </motion.div>

          <div className="relative flex justify-center md:justify-end">
            <div className="steve-float"><ImageWithFallback src="/steve.png" alt="Steve" imgStyle={{ width: 180, height: 'auto' }} fallback={<div className="text-8xl">🧑</div>} /></div>
            <div className="panel absolute -bottom-4 left-0 hidden w-60 p-3 sm:block">
              <p className="text-xs text-mute">Example request</p>
              <p className="mt-1 text-sm text-ink">“A medieval castle with four towers and a courtyard.”</p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="font-pixel text-2xl text-gold-soft">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="panel p-5">
              <div className="mb-3 flex items-center gap-3">
                <span className="step-number">{i + 1}</span><Icon size={20} className="text-moss-light" />
              </div>
              <h3 className="font-pixel text-base text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mute">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-mute">New to schematics? Read the <Link className="text-moss-light underline" to="/guide">install guide</Link>.</p>
      </section>

      {/* Features */}
      <section className="border-y-2 border-line bg-panel/60">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-pixel text-2xl text-gold-soft">Everything for a building workstation</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 border-2 border-line bg-panel2 p-4 shadow-inset">
                <Icon size={22} className="mt-0.5 shrink-0 text-gold" />
                <div><h3 className="text-sm font-bold text-ink">{title}</h3><p className="mt-1 text-sm leading-relaxed text-mute">{text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured structures */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-pixel text-2xl text-gold-soft">Featured structures</h2>
          <Link to="/gallery" className="flex items-center gap-1 text-sm text-moss-light hover:underline">View gallery <ArrowRight size={14} /></Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {galleryItems.map((g) => (
            <Link key={g.id} to="/gallery" className="gallery-card block">
              <ImageWithFallback src={g.img} alt={g.title} imgStyle={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }} fallback={<PixelThumb seed={g.id} />} />
              <div className="p-3"><h3 className="font-pixel text-sm text-gold-soft">{g.title}</h3><p className="mt-1 text-xs text-stone-light">{g.category}</p></div>
            </Link>
          ))}
        </div>
      </section>

      {/* Chest CTA (kept from 1.0) */}
      <section className="dirt-bg-blur">
        <div className="flex flex-col items-center px-4 py-16 text-center">
          <div className="chest-wrapper" onClick={openInventory} role="button" tabIndex={0} aria-label="Open the inventory"
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openInventory()}>
            <ImageWithFallback src="/chest.png" alt="Chest" imgStyle={{ width: 112, height: 112 }} fallback={<div className="text-7xl">📦</div>} />
          </div>
          <p className="chest-caption font-pixel mt-3">Open me!</p>
          <p className="mt-4 max-w-md text-sm text-stone-light">Jump straight to the workspace, the install guide, the gallery or the mod downloads.</p>
        </div>
      </section>

      {inventoryOpen && <InventoryOverlay onClose={closeInventory} />}
    </>
  );
}
