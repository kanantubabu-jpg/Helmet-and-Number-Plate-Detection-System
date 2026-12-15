import { VideoFrame } from "@/types";

export async function extractFramesFromVideo(
  videoFile: File,
  onProgress: (progress: number, currentFrame: number, totalFrames: number) => void,
  frameInterval: number = 1 // seconds between frames
): Promise<VideoFrame[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }
    
    const frames: VideoFrame[] = [];
    const url = URL.createObjectURL(videoFile);
    
    video.src = url;
    video.muted = true;
    video.preload = 'auto';
    
    video.onloadedmetadata = () => {
      const duration = video.duration;
      const totalFrames = Math.floor(duration / frameInterval);
      
      // Use 720px for good balance of speed + plate readability
      const maxWidth = 720;
      canvas.width = Math.min(video.videoWidth, maxWidth);
      canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);
      
      let currentTime = 0;
      let frameCount = 0;
      
      const captureFrame = () => {
        if (currentTime > duration) {
          URL.revokeObjectURL(url);
          resolve(frames);
          return;
        }
        
        video.currentTime = currentTime;
      };
      
      video.onseeked = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Quality 0.6 — readable plates while keeping reasonable size
        const imageData = canvas.toDataURL('image/jpeg', 0.6);
        frames.push({
          timestamp: currentTime,
          imageData
        });
        
        frameCount++;
        onProgress((frameCount / totalFrames) * 100, frameCount, totalFrames);
        
        currentTime += frameInterval;
        captureFrame();
      };
      
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Error loading video'));
      };
      
      captureFrame();
    };
    
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Error loading video file'));
    };
  });
}

/**
 * Re-capture a specific frame at high quality for violation storage.
 * Uses full resolution and high JPEG quality for clear evidence images.
 */
export async function recaptureFrameHighQuality(
  videoFile: File,
  timestamp: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }
    
    const url = URL.createObjectURL(videoFile);
    video.src = url;
    video.muted = true;
    video.preload = 'auto';
    
    video.onloadedmetadata = () => {
      // Use FULL native resolution up to 1920px for crystal-clear plate reading
      const maxWidth = 1920;
      canvas.width = Math.min(video.videoWidth, maxWidth);
      canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);

      video.currentTime = timestamp;
    };

    video.onseeked = () => {
      // Enable high-quality smoothing for upscaled rendering
      ctx.imageSmoothingEnabled = true;
      (ctx as any).imageSmoothingQuality = 'high';
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      // Near-lossless JPEG for sharp evidence images
      const imageData = canvas.toDataURL('image/jpeg', 0.95);
      URL.revokeObjectURL(url);
      resolve(imageData);
    };
    
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Error loading video for high-quality capture'));
    };
  });
}

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}
