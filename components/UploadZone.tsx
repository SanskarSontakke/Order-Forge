import React, { useCallback, useState } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';

interface UploadZoneProps {
  onImageSelected: (base64: string, mimeType: string) => void;
}

const UploadZone: React.FC<UploadZoneProps> = ({ onImageSelected }) => {
  const [isDragging, setIsDragging] = useState(false);

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      // Remove data URL prefix to get raw base64
      const base64 = result.split(',')[1];
      onImageSelected(base64, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  }, [onImageSelected]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`
        relative group cursor-pointer
        border-2 border-dashed p-12
        transition-all duration-300 ease-in-out
        flex flex-col items-center justify-center text-center
        ${isDragging 
          ? 'border-blue-400 bg-blue-900/10' 
          : 'border-slate-700 hover:border-blue-400 hover:bg-slate-900/30 bg-slate-950'
        }
      `}
    >
      <input
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
      />
      
      <div className={`
        p-4 mb-4 transition-colors duration-300 border
        ${isDragging 
          ? 'bg-blue-500 text-white border-blue-500' 
          : 'bg-slate-950 text-blue-400 border-slate-700 group-hover:border-blue-400 group-hover:text-blue-300'
        }
      `}>
        {isDragging ? <Upload size={32} /> : <ImageIcon size={32} />}
      </div>
      
      <h3 className={`text-lg font-bold mb-1 uppercase tracking-wide transition-colors ${isDragging ? 'text-blue-400' : 'text-white group-hover:text-blue-400'}`}>
        {isDragging ? 'Initiate Upload' : 'Upload Source Image'}
      </h3>
      <p className="text-sm text-slate-500 max-w-xs mx-auto">
        Drag and drop or click to select
      </p>
    </div>
  );
};

export default UploadZone;