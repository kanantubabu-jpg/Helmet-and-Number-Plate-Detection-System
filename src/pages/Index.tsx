import { useState, useCallback } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { VideoUpload } from '@/components/VideoUpload';
import { ProcessingStatus } from '@/components/ProcessingStatus';
import { ViolationGallery } from '@/components/ViolationGallery';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { LiveVideoCapture } from '@/components/LiveVideoCapture';
import { LiveViolationCounter } from '@/components/LiveViolationCounter';
import { Shield, Upload, Images, BarChart3, Plus, Video, Settings, Zap, FileText, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { extractFramesFromVideo, recaptureFrameHighQuality } from '@/lib/video-processor';
import { createProcessingJob, updateProcessingJob, createViolation, getLocations, analyzeFrame, createLocation, getAdminSettings } from '@/lib/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { Location } from '@/types';

const Index = () => {
  const [activeTab, setActiveTab] = useState('upload');
  const [uploadMode, setUploadMode] = useState<'upload' | 'live'>('upload');
  const [processingMode, setProcessingMode] = useState<'fast' | 'accurate'>('fast');
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationDescription, setNewLocationDescription] = useState('');
  const [isAddingLocation, setIsAddingLocation] = useState(false);
  const [processingState, setProcessingState] = useState({
    fileName: '',
    status: 'extracting' as 'extracting' | 'analyzing' | 'completed' | 'failed',
    progress: 0,
    currentFrame: 0,
    totalFrames: 0,
    violationsFound: 0,
    errorMessage: ''
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ['locations'],
    queryFn: getLocations
  });

  const handleAddLocation = async () => {
    if (!newLocationName.trim()) {
      toast({ title: "Error", description: "Please enter a location name", variant: "destructive" });
      return;
    }
    setIsAddingLocation(true);
    try {
      const newLocation = await createLocation(newLocationName.trim(), newLocationDescription.trim() || undefined);
      await queryClient.invalidateQueries({ queryKey: ['locations'] });
      setSelectedLocation(newLocation.id);
      setShowAddLocation(false);
      setNewLocationName('');
      setNewLocationDescription('');
      toast({ title: "Location Added", description: `"${newLocation.name}" has been added successfully.` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to add location. Please try again.", variant: "destructive" });
    } finally {
      setIsAddingLocation(false);
    }
  };

  const handleLocationChange = (value: string) => {
    if (value === "add-new") {
      setShowAddLocation(true);
    } else if (value === "none") {
      setSelectedLocation('');
    } else {
      setSelectedLocation(value);
    }
  };

  const handleFileSelect = useCallback(async (file: File) => {
    setIsProcessing(true);
    setProcessingState({
      fileName: file.name,
      status: 'extracting',
      progress: 0,
      currentFrame: 0,
      totalFrames: 0,
      violationsFound: 0,
      errorMessage: ''
    });

    try {
      const job = await createProcessingJob(file.name, file.size, selectedLocation || undefined);
      
      const fileSizeMB = file.size / (1024 * 1024);
      const frameInterval = fileSizeMB > 500 ? 20 : fileSizeMB > 100 ? 15 : fileSizeMB > 30 ? 10 : 8;
      
      const frames = await extractFramesFromVideo(
        file,
        (progress, currentFrame, totalFrames) => {
          setProcessingState(prev => ({
            ...prev,
            status: 'extracting',
            currentFrame,
            totalFrames,
            progress: progress * 0.2
          }));
        },
        frameInterval
      );
      
      setProcessingState(prev => ({ ...prev, status: 'analyzing', totalFrames: frames.length }));
      
      let violationsCount = 0;
      const BATCH_SIZE = 16;
      const violationWrites: Promise<unknown>[] = [];
      const detectedKeys = new Set<string>();
      const DUPLICATE_TIME_WINDOW = 30;
      let lastDetectionTime = -DUPLICATE_TIME_WINDOW;
      
      const isDuplicate = (plateNumber: string | null, timestamp: number): boolean => {
        if (plateNumber) {
          const normalizedPlate = plateNumber.toUpperCase().replace(/[\s-]/g, '');
          if (detectedKeys.has(normalizedPlate)) return true;
        }
        if (timestamp - lastDetectionTime < DUPLICATE_TIME_WINDOW) return true;
        return false;
      };
      
      const recordDetection = (plateNumber: string | null, timestamp: number) => {
        lastDetectionTime = timestamp;
        if (plateNumber) {
          detectedKeys.add(plateNumber.toUpperCase().replace(/[\s-]/g, ''));
        }
      };
      
      for (let i = 0; i < frames.length; i += BATCH_SIZE) {
        const batch = frames.slice(i, Math.min(i + BATCH_SIZE, frames.length));
        
        const results = await Promise.allSettled(
          batch.map(async (frame) => {
            try {
              const result = await analyzeFrame(frame.imageData, processingMode);
              return { frame, result };
            } catch (error) {
              console.error('Error analyzing frame:', error);
              return null;
            }
          })
        );
        
        const adminSettings = getAdminSettings();
        const minConfidence = (parseFloat(adminSettings.confidenceThreshold) || 70) / 100;
        
        for (const res of results) {
          if (res.status === 'fulfilled' && res.value?.result?.hasViolation && res.value.result.confidence >= minConfidence) {
            const { frame, result } = res.value;
            if (isDuplicate(result.plateNumber, frame.timestamp)) continue;
            recordDetection(result.plateNumber, frame.timestamp);
            violationsCount++;

            violationWrites.push(
              recaptureFrameHighQuality(file, frame.timestamp)
                .catch((e) => {
                  console.warn('High-quality recapture failed, using original frame', e);
                  return frame.imageData;
                })
                .then((highQualityImage) =>
                  createViolation({
                    job_id: job.id,
                    location_id: selectedLocation || undefined,
                    plate_number: result.plateNumber || undefined,
                    confidence_score: result.confidence,
                    frame_image_url: highQualityImage,
                    frame_timestamp: frame.timestamp,
                  })
                )
                .catch((e) => console.error('Failed to save violation', e))
            );
          }
        }
        
        const processedCount = Math.min(i + BATCH_SIZE, frames.length);
        setProcessingState(prev => ({
          ...prev,
          currentFrame: processedCount,
          progress: 20 + (processedCount / frames.length) * 80,
          violationsFound: violationsCount
        }));
        
        if (i % 10 === 0 || processedCount === frames.length) {
          await updateProcessingJob(job.id, {
            processed_frames: processedCount,
            total_frames: frames.length,
            status: 'processing'
          });
        }
      }
      
      await Promise.allSettled(violationWrites);
      await updateProcessingJob(job.id, { status: 'completed', processed_frames: frames.length, total_frames: frames.length });
      await queryClient.invalidateQueries({ queryKey: ['violations'] });
      await queryClient.invalidateQueries({ queryKey: ['processing_jobs'] });
      setProcessingState(prev => ({ ...prev, status: 'completed', progress: 100, violationsFound: violationsCount }));
      toast({ title: "Processing Complete", description: `Found ${violationsCount} violation(s) in ${file.name}` });
      setTimeout(() => { setIsProcessing(false); setActiveTab('violations'); }, 1500);
      
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      setProcessingState(prev => ({ ...prev, status: 'failed', errorMessage: message }));
      toast({ title: "Error", description: message, variant: "destructive" });
      setIsProcessing(false);
    }
  }, [selectedLocation, toast, processingMode, queryClient]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 animate-fade-in">
              <div className="p-2 gradient-primary rounded-lg glow-primary">
                <Shield className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gradient">Helmet Violation Detector</h1>
                <p className="text-sm text-muted-foreground">Client-Side AI Traffic Safety Suite</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/challans')}
                className="hidden md:flex items-center gap-2 border-primary/20 hover:bg-primary/5"
              >
                <FileText className="h-4 w-4" />
                Challans
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/owners')}
                className="hidden md:flex items-center gap-2 border-primary/20 hover:bg-primary/5"
              >
                <Users className="h-4 w-4" />
                Owners
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/admin')}
                className="flex items-center gap-2 border-primary/20 hover:bg-primary/5"
              >
                <Settings className="h-4 w-4" />
                Admin
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Live Counter */}
        <div className="animate-fade-in">
          <LiveViolationCounter />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6 animate-fade-in">
          <TabsList className="grid w-full max-w-md grid-cols-3 mx-auto glass">
            <TabsTrigger value="upload" className="flex items-center gap-2" disabled={isProcessing}>
              <Upload className="h-4 w-4" />
              <span className="hidden sm:inline">Upload</span>
            </TabsTrigger>
            <TabsTrigger value="violations" className="flex items-center gap-2" disabled={isProcessing}>
              <Images className="h-4 w-4" />
              <span className="hidden sm:inline">Violations</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2" disabled={isProcessing}>
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-6">
            <Card className="card-hover border-primary/10">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-warning" />
                      Detect Helmet Violations
                    </CardTitle>
                    <CardDescription>
                      Upload a traffic video or stream live camera feed for client-side AI analysis
                    </CardDescription>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant={uploadMode === 'upload' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setUploadMode('upload')}
                      className={uploadMode === 'upload' ? 'gradient-primary text-primary-foreground' : ''}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Upload Video
                    </Button>
                    <Button
                      variant={uploadMode === 'live' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setUploadMode('live')}
                      className={uploadMode === 'live' ? 'gradient-primary text-primary-foreground' : ''}
                    >
                      <Video className="w-4 h-4 mr-2" />
                      Live Video
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="location">Camera Location (Optional)</Label>
                  <Select value={selectedLocation || "none"} onValueChange={handleLocationChange}>
                    <SelectTrigger id="location">
                      <SelectValue placeholder="Select location..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No location</SelectItem>
                      {locations.filter(loc => loc.id).map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                      ))}
                      <SelectItem value="add-new" className="text-primary">
                        <span className="flex items-center gap-2">
                          <Plus className="h-4 w-4" />
                          Add new location...
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Processing Mode</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={processingMode === 'fast' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setProcessingMode('fast')}
                      className={processingMode === 'fast' ? 'gradient-primary text-primary-foreground' : ''}
                    >
                      <Zap className="w-4 h-4 mr-2" />
                      Fast Mode
                    </Button>
                    <Button
                      variant={processingMode === 'accurate' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setProcessingMode('accurate')}
                      className={processingMode === 'accurate' ? 'gradient-primary text-primary-foreground' : ''}
                    >
                      <Shield className="w-4 h-4 mr-2" />
                      Accurate Mode
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {processingMode === 'fast' 
                      ? 'Ultra-fast frame analysis, optimized for standard video clips' 
                      : 'High precision frame detection with deep OCR extraction'}
                  </p>
                </div>
                
                {uploadMode === 'upload' && (
                  <div className="animate-fade-in">
                    <VideoUpload onFileSelect={handleFileSelect} isProcessing={isProcessing} />
                    {isProcessing && (
                      <div className="mt-6">
                        <ProcessingStatus
                          fileName={processingState.fileName}
                          status={processingState.status}
                          progress={processingState.progress}
                          currentFrame={processingState.currentFrame}
                          totalFrames={processingState.totalFrames}
                          violationsFound={processingState.violationsFound}
                          errorMessage={processingState.errorMessage}
                        />
                      </div>
                    )}
                  </div>
                )}
                
                {uploadMode === 'live' && (
                  <div className="animate-fade-in">
                    <LiveVideoCapture locationId={selectedLocation || undefined} />
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="violations" className="animate-fade-in">
            <ViolationGallery />
          </TabsContent>

          <TabsContent value="analytics" className="animate-fade-in">
            <AnalyticsDashboard />
          </TabsContent>
        </Tabs>
      </main>

      {/* Add Location Dialog */}
      <Dialog open={showAddLocation} onOpenChange={setShowAddLocation}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Camera Location</DialogTitle>
            <DialogDescription>Create a new camera checkpoint to organize traffic footage.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="location-name">Location Name *</Label>
              <Input id="location-name" placeholder="e.g., Main Road Checkpoint" value={newLocationName} onChange={(e) => setNewLocationName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location-description">Description (Optional)</Label>
              <Input id="location-description" placeholder="e.g., Camera near the traffic signal" value={newLocationDescription} onChange={(e) => setNewLocationDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddLocation(false)}>Cancel</Button>
            <Button onClick={handleAddLocation} disabled={isAddingLocation}>{isAddingLocation ? "Adding..." : "Add Location"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Index;
