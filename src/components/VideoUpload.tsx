import React, { useCallback, useState } from 'react';
import { Upload, Video, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VideoUploadProps {
  onFileSelect: (file: File) => void;
  isProcessing: boolean;
}

export function VideoUpload({ onFileSelect, isProcessing }: VideoUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const validateFile = (file: File): Promise<boolean> => {
    return new Promise((resolve) => {
      const validTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/quicktime', 'video/x-msvideo', 'video/webm'];
      if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|avi|mov|webm)$/i)) {
        setError('Please upload a valid video file (MP4, AVI, MOV, or WebM)');
        resolve(false);
        return;
      }

      // Check video duration (max 24 hours)
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(video.src);
        const maxDuration = 24 * 60 * 60; // 24 hours in seconds
        if (video.duration > maxDuration) {
          setError('Video exceeds the maximum allowed duration of 24 hours');
          resolve(false);
          return;
        }
        setError(null);
        resolve(true);
      };
      video.onerror = () => {
        URL.revokeObjectURL(video.src);
        setError(null);
        resolve(true); // Allow if metadata can't be read
      };
      video.src = URL.createObjectURL(file);
    });
  };

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (await validateFile(file)) {
        onFileSelect(file);
      }
    }
  }, [onFileSelect]);

  const handleFileInput = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (await validateFile(file)) {
        onFileSelect(file);
      }
    }
  }, [onFileSelect]);

  return (
    <div className="w-full">
      <div
        className={cn(
          "relative border-2 border-dashed rounded-xl p-12 transition-all duration-300 cursor-pointer",
          "flex flex-col items-center justify-center gap-4",
          isDragging 
            ? "border-primary bg-primary/5 scale-[1.02]" 
            : "border-border hover:border-primary/50 hover:bg-muted/50",
          isProcessing && "opacity-50 pointer-events-none"
        )}
        onDragEnter={handleDragIn}
        onDragLeave={handleDragOut}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => document.getElementById('video-input')?.click()}
      >
        <input
          id="video-input"
          type="file"
          accept="video/*"
          onChange={handleFileInput}
          className="hidden"
          disabled={isProcessing}
        />
        
        <div className={cn(
          "w-20 h-20 rounded-2xl flex items-center justify-center transition-colors",
          isDragging ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
        )}>
          {isDragging ? (
            <Upload className="w-10 h-10" />
          ) : (
            <Video className="w-10 h-10" />
          )}
        </div>
        
        <div className="text-center">
          <p className="text-lg font-medium">
            {isDragging ? "Drop your video here" : "Drag & drop your traffic video"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            or click to browse • MP4, AVI, MOV, WebM • Max 24 hours
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm mt-2">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}
      </div>
    </div>
  );
}