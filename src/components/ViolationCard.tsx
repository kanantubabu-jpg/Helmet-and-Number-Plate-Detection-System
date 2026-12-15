import { useState } from 'react';
import { Violation } from '@/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, MapPin, Clock, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ViolationReviewDialog } from './ViolationReviewDialog';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface ViolationCardProps {
  violation: Violation;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
  onUpdate: () => void;
  onRefresh?: () => void;
}

export function ViolationCard({ 
  violation, 
  isSelectionMode, 
  isSelected, 
  onToggleSelect, 
  onUpdate, 
  onRefresh 
}: ViolationCardProps) {
  const [showReview, setShowReview] = useState(false);
  const { toast } = useToast();

  const statusColors = {
    pending: 'bg-warning/10 text-warning border-warning/20',
    confirmed: 'bg-success/10 text-success border-success/20',
    rejected: 'bg-muted text-muted-foreground border-border'
  };

  const formatTime = (timestamp: number) => {
    const mins = Math.floor(timestamp / 60);
    const secs = Math.floor(timestamp % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDelete = () => {
    onUpdate();
  };

  const handleCardClick = () => {
    if (isSelectionMode && onToggleSelect) {
      onToggleSelect();
    }
  };

  return (
    <>
      <Card 
        className={cn(
          "group overflow-hidden hover:shadow-lg transition-all cursor-pointer",
          isSelected && "ring-2 ring-primary"
        )}
        onClick={handleCardClick}
      >
        <div className="aspect-video relative bg-muted overflow-hidden">
          {violation.frame_image_url ? (
            <img 
              src={violation.frame_image_url} 
              alt="Violation frame"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-muted-foreground text-sm">No image</span>
            </div>
          )}
          
          {/* Selection checkbox */}
          {isSelectionMode && (
            <div className="absolute top-2 left-2 z-10">
              <Checkbox 
                checked={isSelected} 
                onCheckedChange={onToggleSelect}
                onClick={(e) => e.stopPropagation()}
                className="bg-background/80 backdrop-blur-sm"
              />
            </div>
          )}
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          
          {/* Action buttons - only show when not in selection mode */}
          {!isSelectionMode && (
            <div className="absolute bottom-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                size="sm"
                variant="secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowReview(true);
                }}
              >
                <Eye className="w-4 h-4 mr-1" />
                Review
              </Button>
              
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="sm" 
                    variant="destructive"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Violation</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete this violation record? You can undo this action within 5 seconds.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
          
          <Badge 
            className={cn(
              "absolute top-2 right-2",
              statusColors[violation.review_status]
            )}
          >
            {violation.review_status}
          </Badge>
        </div>
        
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-lg font-semibold">
              {violation.plate_number || 'Not detected'}
            </span>
            {violation.confidence_score && (
              <span className="text-xs text-muted-foreground">
                {Math.round(violation.confidence_score * 100)}% confidence
              </span>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            {violation.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {violation.location.name}
              </span>
            )}
            {violation.frame_timestamp !== null && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatTime(violation.frame_timestamp)}
              </span>
            )}
          </div>
          
          <div className="text-xs text-muted-foreground">
            {new Date(violation.created_at).toLocaleString()}
          </div>
        </div>
      </Card>
      
      <ViolationReviewDialog
        violation={violation}
        open={showReview}
        onOpenChange={setShowReview}
        onUpdate={onRefresh || onUpdate}
      />
    </>
  );
}
