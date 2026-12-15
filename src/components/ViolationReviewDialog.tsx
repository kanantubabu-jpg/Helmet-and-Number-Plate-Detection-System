import { useState } from 'react';
import { Violation } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, XCircle, Loader2, MapPin, Clock, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { updateViolation } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ViolationReviewDialogProps {
  violation: Violation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

export function ViolationReviewDialog({ 
  violation, 
  open, 
  onOpenChange, 
  onUpdate 
}: ViolationReviewDialogProps) {
  const [plateNumber, setPlateNumber] = useState(violation.plate_number || '');
  const [notes, setNotes] = useState(violation.notes || '');
  const [isLoading, setIsLoading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const { toast } = useToast();

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.5, 9));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.5, 0.5));
  const handleZoomReset = () => setZoom(1);

  const handleUpdate = async (status: 'confirmed' | 'rejected') => {
    setIsLoading(true);
    try {
      await updateViolation(violation.id, {
        plate_number: plateNumber || null,
        notes: notes || null,
        review_status: status
      });
      toast({
        title: status === 'confirmed' ? 'Violation confirmed' : 'Violation rejected',
        description: 'The record has been updated successfully.'
      });
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: 'Error updating violation',
        description: 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const statusColors = {
    pending: 'bg-warning/10 text-warning border-warning/20',
    confirmed: 'bg-success/10 text-success border-success/20',
    rejected: 'bg-muted text-muted-foreground border-border'
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Review Violation
            <Badge className={cn(statusColors[violation.review_status])}>
              {violation.review_status}
            </Badge>
          </DialogTitle>
        </DialogHeader>
        
        <div className="grid md:grid-cols-[1.6fr_1fr] gap-6 mt-4">
          <div className="space-y-4">
            <div className="relative group">
              <div className="rounded-lg overflow-hidden bg-black/90 cursor-grab active:cursor-grabbing" style={{ height: 'min(70vh, 640px)' }}>
                {violation.frame_image_url ? (
                  <div className="w-full h-full overflow-auto flex items-center justify-center">
                    <img
                      src={violation.frame_image_url}
                      alt="Violation frame"
                      loading="eager"
                      decoding="sync"
                      className="max-w-none transition-transform duration-200"
                      style={{
                        transform: `scale(${zoom})`,
                        transformOrigin: 'center center',
                        imageRendering: zoom > 2 ? 'pixelated' : 'auto',
                      }}
                    />
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-muted-foreground">No frame image</span>
                  </div>
                )}
              </div>
              {violation.frame_image_url && (
                <div className="flex items-center gap-1 mt-2">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomOut} disabled={zoom <= 0.5}>
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <span className="text-xs text-muted-foreground w-12 text-center">{Math.round(zoom * 100)}%</span>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomIn} disabled={zoom >= 9}>
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomReset} disabled={zoom === 1}>
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
            
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              {violation.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {violation.location.name}
                </span>
              )}
              {violation.frame_timestamp !== null && (
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatTimestamp(violation.frame_timestamp)}
                </span>
              )}
            </div>
            
            <div className="text-sm text-muted-foreground">
              Detected: {new Date(violation.created_at).toLocaleString()}
            </div>
            
            {violation.confidence_score && (
              <div className="text-sm">
                AI Confidence: <span className="font-medium">{Math.round(violation.confidence_score * 100)}%</span>
              </div>
            )}
          </div>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="plate">License Plate Number</Label>
              <Input
                id="plate"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                placeholder="Enter or correct plate number"
                className="font-mono text-lg"
              />
              <p className="text-xs text-muted-foreground">
                Correct the plate number if AI detection was inaccurate
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes or observations..."
                rows={4}
              />
            </div>
            
            <div className="flex gap-3 pt-4">
              <Button
                className="flex-1 bg-success hover:bg-success/90"
                onClick={() => handleUpdate('confirmed')}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Confirm Violation
                  </>
                )}
              </Button>
              
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleUpdate('rejected')}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <XCircle className="w-4 h-4 mr-2" />
                    Reject (False Positive)
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}