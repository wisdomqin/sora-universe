import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';

const AVAILABLE_MODELS = [
  { value: 'sora_video2', label: 'Sora Video 2 (默认)' },
  { value: 'wan2.2-t2v-plus', label: 'Wan 2.2 T2V Plus' },
  { value: 'wan2.2-i2v-plus', label: 'Wan 2.2 I2V Plus' },
  { value: 'wan2.5-t2v-preview', label: 'Wan 2.5 T2V Preview' },
  { value: 'veo2', label: 'Veo 2' },
  { value: 'veo3', label: 'Veo 3' },
  { value: 'doubao-seedance-1-0-pro-250528', label: 'Doubao Seedance Pro' },
];

const CreateObjectModal: React.FC = () => {
  const { isCreateModalOpen, setCreateModalOpen, createGameObject } = useGameStore();
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('sora_video2');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isCreateModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!prompt.trim()) {
      alert('Please enter a prompt');
      return;
    }

    setIsSubmitting(true);

    try {
      let inputReference: string | undefined;

      // Convert image to base64 if provided
      if (imageFile) {
        const reader = new FileReader();
        inputReference = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(imageFile);
        });
      }

      await createGameObject(prompt, model, inputReference);

      // Reset form
      setPrompt('');
      setModel('sora_video2');
      setImageFile(null);
      setCreateModalOpen(false);
    } catch (error) {
      console.error('Failed to create object:', error);
      alert('Failed to create object');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setCreateModalOpen(false);
      setPrompt('');
      setModel('sora_video2');
      setImageFile(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="zelda-panel p-8 max-w-lg w-full mx-4">
        <h2 className="text-xl mb-6 text-zelda-dark">Create New Object</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm mb-2 text-zelda-dark">
              Model
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="zelda-input w-full"
              disabled={isSubmitting}
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm mb-2 text-zelda-dark">
              Prompt (required)
            </label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A magical sword glowing with blue energy"
              className="zelda-input w-full"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-sm mb-2 text-zelda-dark">
              Reference Image (optional)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="zelda-input w-full"
              disabled={isSubmitting}
            />
            {imageFile && (
              <p className="text-xs mt-2 text-zelda-green">{imageFile.name}</p>
            )}
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              className="zelda-btn flex-1"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating...' : 'Create'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="zelda-btn bg-gray-500 flex-1"
              disabled={isSubmitting}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateObjectModal;
