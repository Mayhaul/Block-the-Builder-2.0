import { useState } from 'react';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { projectService } from '../services/projectService';
import { generationService } from '../services/generationService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

// Shared download / delete / regenerate behaviour (with confirmation dialogs) for project lists and detail.
export default function useProjectActions({ onChanged, onDeleted } = {}) {
  const toast = useToast();
  const [deleting, setDeleting] = useState(null);
  const [regenerating, setRegenerating] = useState(null);
  const [busy, setBusy] = useState(false);

  const download = async (project) => {
    try { await projectService.download(project); }
    catch (err) { toast.error(getErrorMessage(err, 'Download failed.')); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await projectService.remove(deleting.id);
      toast.success(`Deleted “${deleting.name}”.`);
      const gone = deleting;
      setDeleting(null);
      onChanged?.();
      onDeleted?.(gone);
    } catch (err) { toast.error(getErrorMessage(err, 'Could not delete the project.')); }
    finally { setBusy(false); }
  };

  const confirmRegenerate = async () => {
    setBusy(true);
    try {
      await generationService.regenerateProject(regenerating.id);
      toast.success(`Regeneration started for “${regenerating.name}”.`);
      setRegenerating(null);
      onChanged?.();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not start regeneration.')); setRegenerating(null); }
    finally { setBusy(false); }
  };

  const dialogs = (
    <>
      <ConfirmDialog open={!!deleting} danger title="Delete project?" confirmLabel="Delete" loading={busy}
        message={`“${deleting?.name}” and its schematic will be removed. This cannot be undone.`}
        onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      <ConfirmDialog open={!!regenerating} title="Regenerate structure?" confirmLabel="Regenerate" loading={busy}
        message={`This asks the backend to generate “${regenerating?.name}” again from its saved specification.`}
        onConfirm={confirmRegenerate} onClose={() => setRegenerating(null)} />
    </>
  );

  return { download, askDelete: setDeleting, askRegenerate: setRegenerating, dialogs };
}
