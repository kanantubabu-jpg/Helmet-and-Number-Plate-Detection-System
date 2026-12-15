import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Video, VideoOff, Camera, Download, AlertTriangle, Clock } from 'lucide-react';
import { analyzeFrame, createViolation, getAdminSettings } from '@/lib/api';
import { exportViolationsToExcel } from '@/lib/excel-export';
import { useToast } from '@/hooks/use-toast';
import { Violation } from '@/types';

interface LiveVideoCaptureProps {
  locationId?: string;
}

// Rate limiting configuration
const MIN_INTERVAL = 5000; // Minimum 5 seconds between requests
const MAX_INTERVAL = 30000; // Maximum 30 seconds when rate limited
const BACKOFF_MULTIPLIER = 2;

export function LiveVideoCapture({ locationId }: LiveVideoCaptureProps) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [lastCapture, setLastCapture] = useState<string | null>(null);
  const [stats, setStats] = useState({ framesAnalyzed: 0, violationsFound: 0, duplicatesSkipped: 0 });
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [nextAnalysisIn, setNextAnalysisIn] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentIntervalRef = useRef(MIN_INTERVAL);
  
  // Track detected violations to avoid duplicates (one photo per person)
  const detectedPlatesRef = useRef<Map<string, number>>(new Map());
  const lastDetectionTimeRef = useRef<number>(0);
  const DUPLICATE_COOLDOWN = 60000; // 60 seconds cooldown for same plate
  const MIN_TIME_BETWEEN_CAPTURES = 10000; // 10 seconds minimum between any captures
  
  const { toast } = useToast();

  const scheduleNextAnalysis = useCallback(() => {
    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
    }
    
    const interval = currentIntervalRef.current;
    setNextAnalysisIn(Math.ceil(interval / 1000));
    
    // Countdown timer
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }
    countdownRef.current = setInterval(() => {
      setNextAnalysisIn(prev => Math.max(0, prev - 1));
    }, 1000);
    
    intervalRef.current = setTimeout(() => {
      captureAndAnalyze();
    }, interval);
  }, []);

  const startStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
        currentIntervalRef.current = MIN_INTERVAL;
        setIsRateLimited(false);
        
        // Start analyzing after initial delay
        scheduleNextAnalysis();
        
        toast({
          title: "Live Feed Started",
          description: "Analyzing frames for helmet violations..."
        });
      }
    } catch (error) {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please check permissions.",
        variant: "destructive"
      });
    }
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
      intervalRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setIsAnalyzing(false);
    setIsRateLimited(false);
    setNextAnalysisIn(0);
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing || !streamRef.current) {
      // If still streaming, schedule next analysis
      if (streamRef.current) {
        scheduleNextAnalysis();
      }
      return;
    }
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    if (!ctx || video.readyState !== 4) {
      if (streamRef.current) {
        scheduleNextAnalysis();
      }
      return;
    }
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    const imageData = canvas.toDataURL('image/jpeg', 0.8);
    setLastCapture(imageData);
    setIsAnalyzing(true);
    
    try {
      const result = await analyzeFrame(imageData);
      
      // Success - reset interval to minimum
      currentIntervalRef.current = MIN_INTERVAL;
      setIsRateLimited(false);
      
      // Check for duplicate detection
      const isDuplicate = (plateNumber: string | null): boolean => {
        const now = Date.now();
        
        // Check minimum time between any captures
        if (now - lastDetectionTimeRef.current < MIN_TIME_BETWEEN_CAPTURES) {
          return true;
        }
        
        // If plate detected, check by plate
        if (plateNumber) {
          const normalizedPlate = plateNumber.toUpperCase().replace(/[\s-]/g, '');
          const lastSeen = detectedPlatesRef.current.get(normalizedPlate);
          if (lastSeen && now - lastSeen < DUPLICATE_COOLDOWN) {
            return true;
          }
        }
        return false;
      };
      
      const adminSettings = getAdminSettings();
      const minConfidence = (parseFloat(adminSettings.confidenceThreshold) || 70) / 100;
      const isValidViolation = result.hasViolation && result.confidence >= minConfidence;
      if (isValidViolation && isDuplicate(result.plateNumber)) {
        // Skip duplicate
        setStats(prev => ({
          ...prev,
          framesAnalyzed: prev.framesAnalyzed + 1,
          duplicatesSkipped: prev.duplicatesSkipped + 1
        }));
        console.log('Skipping duplicate plate:', result.plateNumber);
      } else {
        setStats(prev => ({
          ...prev,
          framesAnalyzed: prev.framesAnalyzed + 1,
          violationsFound: prev.violationsFound + (isValidViolation ? 1 : 0)
        }));
        
        if (isValidViolation) {
          // ONLY NO_HELMET + sufficient confidence → CAPTURE → OCR → SAVE VIOLATION
          const now = Date.now();
          lastDetectionTimeRef.current = now;
          if (result.plateNumber) {
            const normalizedPlate = result.plateNumber.toUpperCase().replace(/[\s-]/g, '');
            detectedPlatesRef.current.set(normalizedPlate, now);
          }
          
          const violation = await createViolation({
            location_id: locationId || undefined,
            plate_number: result.plateNumber || undefined,
            confidence_score: result.confidence,
            frame_image_url: imageData,
            frame_timestamp: Date.now() / 1000
          });
          setViolations(prev => [violation, ...prev]);
          
          toast({
            title: "Violation Detected!",
            description: result.plateNumber 
              ? `Plate: ${result.plateNumber} (${Math.round(result.confidence * 100)}% confidence)`
              : `No helmet detected (${Math.round(result.confidence * 100)}% confidence)`,
            variant: "destructive"
          });
        }
      }
    } catch (error: any) {
      console.error('Analysis error:', error);
      
      // Check if rate limited
      const isRateLimitError = error?.message?.includes('429') || 
                               error?.message?.includes('rate') ||
                               error?.message?.includes('Rate');
      
      if (isRateLimitError) {
        // Increase interval with exponential backoff
        currentIntervalRef.current = Math.min(
          currentIntervalRef.current * BACKOFF_MULTIPLIER,
          MAX_INTERVAL
        );
        setIsRateLimited(true);
        
        toast({
          title: "Rate Limited",
          description: `Slowing down analysis. Next attempt in ${Math.ceil(currentIntervalRef.current / 1000)}s`,
          variant: "destructive"
        });
      } else {
        toast({
          title: "Analysis Failed",
          description: error?.message || 'Unable to analyze the video frame.',
          variant: "destructive"
        });
      }
    } finally {
      setIsAnalyzing(false);
      
      // Schedule next analysis if still streaming
      if (streamRef.current) {
        scheduleNextAnalysis();
      }
    }
  }, [isAnalyzing, locationId, toast, scheduleNextAnalysis]);

  const exportToExcel = () => {
    if (violations.length === 0) {
      toast({
        title: "No Data",
        description: "No violations to export yet.",
        variant: "destructive"
      });
      return;
    }
    
    exportViolationsToExcel(violations);
    toast({
      title: "Export Complete",
      description: `Exported ${violations.length} violations to Excel.`
    });
  };

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, []);

  // Auto-export every 10 violations
  useEffect(() => {
    if (violations.length > 0 && violations.length % 10 === 0) {
      exportViolationsToExcel(violations);
      toast({
        title: "Auto-Export",
        description: `Auto-saved ${violations.length} violations to Excel.`
      });
    }
  }, [violations.length]);

  return (
    <div className="space-y-6">
      {/* Video Feed */}
      <Card className="overflow-hidden">
        <CardContent className="p-0 relative">
          <div className="aspect-video bg-muted flex items-center justify-center relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${!isStreaming ? 'hidden' : ''}`}
            />
            
            {!isStreaming && (
              <div className="text-center space-y-4">
                <Video className="w-16 h-16 mx-auto text-muted-foreground" />
                <p className="text-muted-foreground">Click "Start Live Feed" to begin</p>
              </div>
            )}
            
            {isAnalyzing && (
              <div className="absolute top-4 right-4">
                <Badge variant="secondary" className="animate-pulse">
                  <Camera className="w-3 h-3 mr-1" />
                  Analyzing...
                </Badge>
              </div>
            )}
            
            {isStreaming && !isAnalyzing && nextAnalysisIn > 0 && (
              <div className="absolute top-4 right-4">
                <Badge variant={isRateLimited ? "destructive" : "outline"}>
                  <Clock className="w-3 h-3 mr-1" />
                  Next: {nextAnalysisIn}s
                </Badge>
              </div>
            )}
            
            {isStreaming && stats.violationsFound > 0 && (
              <div className="absolute top-4 left-4">
                <Badge variant="destructive">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {stats.violationsFound} Violation{stats.violationsFound !== 1 ? 's' : ''}
                </Badge>
              </div>
            )}
            
            {isRateLimited && (
              <div className="absolute bottom-4 left-4 right-4">
                <div className="bg-destructive/90 text-destructive-foreground text-xs px-3 py-2 rounded-md text-center">
                  Rate limited - analysis slowed to avoid errors
                </div>
              </div>
            )}
          </div>
          
          <canvas ref={canvasRef} className="hidden" />
        </CardContent>
      </Card>

      {/* Controls */}
      <div className="flex flex-wrap gap-4">
        {!isStreaming ? (
          <Button onClick={startStream} className="flex-1 sm:flex-none">
            <Video className="w-4 h-4 mr-2" />
            Start Live Feed
          </Button>
        ) : (
          <Button onClick={stopStream} variant="destructive" className="flex-1 sm:flex-none">
            <VideoOff className="w-4 h-4 mr-2" />
            Stop Feed
          </Button>
        )}
        
        <Button 
          onClick={exportToExcel} 
          variant="outline"
          disabled={violations.length === 0}
          className="flex-1 sm:flex-none"
        >
          <Download className="w-4 h-4 mr-2" />
          Export to Excel ({violations.length})
        </Button>
      </div>

      {/* Stats */}
      {isStreaming && (
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{stats.framesAnalyzed}</p>
              <p className="text-sm text-muted-foreground">Frames Analyzed</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-destructive">{stats.violationsFound}</p>
              <p className="text-sm text-muted-foreground">Violations Found</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent Violations */}
      {violations.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-medium">Recent Detections</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-64 overflow-y-auto">
            {violations.slice(0, 8).map((v) => (
              <div key={v.id} className="relative rounded-lg overflow-hidden border border-border">
                {v.frame_image_url && (
                  <img 
                    src={v.frame_image_url} 
                    alt="Violation" 
                    className="w-full aspect-video object-cover"
                  />
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                  <p className="text-xs text-white font-medium truncate">
                    {v.plate_number || 'Unknown plate'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
