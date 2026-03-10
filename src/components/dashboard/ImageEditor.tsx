import { useEffect, useRef, useState } from "react";

interface ImageEditorProps {
  imageData: string;
  fileName: string;
  onSave: (editedData: string, fileName: string) => void;
  onClose: () => void;
}

export default function ImageEditor({
  imageData,
  fileName,
  onSave,
  onClose,
}: ImageEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = img.width;
      canvas.height = img.height;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.translate(-canvas.width / 2, -canvas.height / 2);

      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    };
    img.src = imageData;
  }, [imageData, brightness, contrast, saturation, rotation]);

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const editedData = canvas.toDataURL("image/jpeg");
    onSave(editedData, fileName);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 sticky top-0 bg-white">
          <h2 className="text-lg font-bold">Edit Image</h2>
          <button
            onClick={onClose}
            className="text-slate-600 hover:text-slate-800 text-xl"
          >
            ×
          </button>
        </div>

        <div className="p-4">
          {/* Canvas Preview */}
          <div className="mb-4 flex justify-center bg-slate-100 p-4 rounded">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-64 border border-slate-300 rounded"
            />
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Brightness: {brightness}%
              </label>
              <input
                type="range"
                min="0"
                max="200"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Contrast: {contrast}%
              </label>
              <input
                type="range"
                min="0"
                max="200"
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Saturation: {saturation}%
              </label>
              <input
                type="range"
                min="0"
                max="200"
                value={saturation}
                onChange={(e) => setSaturation(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Rotation: {rotation}°
              </label>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setRotation((r) => (r - 90) % 360)}
                  className="px-3 py-2 bg-slate-200 rounded hover:bg-slate-300 text-sm"
                >
                  ↺ -90°
                </button>
                <input
                  type="range"
                  min="0"
                  max="359"
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                  className="flex-1"
                />
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="px-3 py-2 bg-slate-200 rounded hover:bg-slate-300 text-sm"
                >
                  ↻ +90°
                </button>
              </div>
            </div>

            <div>
              <button
                onClick={() => {
                  setBrightness(100);
                  setContrast(100);
                  setSaturation(100);
                  setRotation(0);
                }}
                className="w-full px-3 py-2 bg-slate-300 rounded hover:bg-slate-400 text-sm font-medium"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end space-x-2 p-4 border-t border-slate-200 bg-slate-50 sticky bottom-0">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 rounded hover:bg-slate-300 text-sm font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm font-medium"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
