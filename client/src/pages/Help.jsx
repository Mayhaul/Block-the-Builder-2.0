import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ImageWithFallback from '../components/ImageWithFallback';
import commands from '../data/commands';
import siteConfig from '../config/siteConfig';

const green = { color: '#7fff7f' };

function Step({ n, title, img, alt, fallbackLabel, children, after }) {
  return (
    <div className="step-card">
      <div className="flex items-start gap-4">
        <div className="step-number shrink-0">{n}</div>
        <div className="min-w-0 flex-1">
          <h3 style={{ color: '#ffcc00', fontSize: 16 }}>{title}</h3>
          <p style={{ color: '#ccc', fontSize: 13, marginTop: 6 }}>{children}</p>
          <div className="step-img-placeholder mt-3">
            <ImageWithFallback
              src={img}
              alt={alt}
              imgStyle={{ width: '100%', height: '100%', objectFit: 'cover' }}
              fallback={fallbackLabel}
            />
          </div>
          {after}
        </div>
      </div>
    </div>
  );
}

export default function Help() {
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const copyCmd = (text) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setToast(`Copied: ${text}`);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 1500);
      })
      .catch(() => {});
  };

  return (
    <div className="dirt-bg-blur font-pixel" style={{ minHeight: '100%' }}>
      <div className="px-4 py-12 max-w-3xl mx-auto" style={{ minHeight: 'calc(100vh - 80px)' }}>
        <h2 className="heading-gold mb-8 text-center" style={{ fontSize: 28 }}>Steps to Use</h2>

        <Step n={1} title="Install Fabric Loader" img="/step1.png" alt="Install Fabric" fallbackLabel="📥 step1.png">
          Download and install the Fabric mod loader for your Minecraft version.
        </Step>

        <Step
          n={2}
          title="Install WorldEdit"
          img="/step2.png"
          alt="Install Mod"
          fallbackLabel="🔧 step2.png"
          after={
            <p style={{ color: '#ccc' }}>
              The usual path is <span style={green}>C:\Users\username\AppData\Roaming\.minecraft\mods</span>
            </p>
          }
        >
          Download the schematics mod and place the .jar in your mods folder.
        </Step>

        <Step
          n={3}
          title="Place Schematic File"
          img="/step3.png"
          alt="Place File"
          fallbackLabel="📁 step3.png"
          after={
            <p style={{ color: '#ccc' }}>
              If there is no such folder like <span style={green}>worldedit/schematics</span> then create it immediately
            </p>
          }
        >
          Move the downloaded .schem file into <span style={green}>.minecraft/config/worldedit/schematics/</span>
        </Step>

        <Step
          n={4}
          title="Load & Paste"
          img="/step4.png"
          alt="Paste Structure"
          fallbackLabel="🏗️ step4.png"
          after={
            <p style={{ color: '#ccc' }}>
              These are the only commands you will mostly need while using my pipeline!
            </p>
          }
        >
          Use the commands below in-game to load and paste your structure!
        </Step>

        <h3 className="heading-gold mt-12 mb-4" style={{ fontSize: 20 }}>Essential Commands</h3>
        {commands.map((c) => (
          <div key={c.cmd} className="cmd-block" onClick={() => copyCmd(c.cmd)}>
            <span>{c.cmd}</span>
            <div className="cmd-desc">{c.desc} (click to copy)</div>
          </div>
        ))}

        {toast && <div className="copy-toast">{toast}</div>}

        <div className="flex justify-center mt-12">
          <button className="mc-btn text-lg" onClick={() => navigate('/mods')}>
            Download Mods &amp; Sources →
          </button>
        </div>

        <h3 className="heading-gold mt-12 mb-4 text-center" style={{ fontSize: 20 }}>Tutorial Video</h3>
        <div
          style={{
            position: 'relative',
            paddingBottom: '56.25%',
            height: 0,
            overflow: 'hidden',
            border: '3px solid #5a4a38',
            boxShadow: '4px 4px 0 rgba(0,0,0,0.4)',
          }}
        >
          <iframe
            title="Tutorial video"
            src={`https://www.youtube-nocookie.com/embed/${siteConfig.youtubeVideoId}`}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}
