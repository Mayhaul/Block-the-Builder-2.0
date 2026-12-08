import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hammer, ArrowLeft } from 'lucide-react';
import { PageContainer, PageHeader } from '../layouts/AppLayout';
import Button from '../components/ui/Button';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { projectService } from '../services/projectService';

export default function NewStructure() {
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const projectName = name.trim();

    if (!projectName) {
      toast.error('Please enter a structure name.');
      return;
    }

    try {
      setCreating(true);
      const project = await projectService.create({ name: projectName });
      toast.success('Structure created. Opening your workspace...');
      navigate(`/workspace/${project.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create your structure.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <PageContainer className="max-w-2xl">
      <PageHeader
        title="Create New Structure"
        subtitle="Give your build a name. You can describe and design it in the workspace next."
        actions={<Button to="/dashboard" icon={ArrowLeft}>Back</Button>}
      />

      <form onSubmit={handleSubmit} className="panel space-y-5 p-5">
        <div>
          <label htmlFor="structure-name" className="mb-2 block text-sm font-semibold text-ink">
            Structure name
          </label>
          <input
            id="structure-name"
            className="field"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Medieval Castle"
            maxLength={100}
            autoFocus
            required
          />
          <p className="mt-2 text-xs text-mute">{name.length}/100 characters</p>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="gold" icon={Hammer} loading={creating} disabled={!name.trim()}>
            Create Structure
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
