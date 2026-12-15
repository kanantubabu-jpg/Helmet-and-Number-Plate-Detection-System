import { Progress } from '@/components/ui/progress';
import { Video, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProcessingStatusProps {
  fileName: string;
  status: 'extracting' | 'analyzing' | 'completed' | 'failed';
  progress: number;
  currentFrame: number;
  totalFrames: number;
  violationsFound: number;
  errorMessage?: string;
}

export function ProcessingStatus({
  fileName,
  status,
  progress,
  currentFrame,
  totalFrames,
  violationsFound,
  errorMessage
}: ProcessingStatusProps) {
  const getStatusIcon = () => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-6 h-6 text-success" />;
      case 'failed':
        return <XCircle className="w-6 h-6 text-destructive" />;
      default:
        return <Loader2 className="w-6 h-6 text-primary animate-spin" />;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'extracting':
        return 'Extracting frames...';
      case 'analyzing':
        return 'Analyzing frames with AI...';
      case 'completed':
        return 'Processing complete!';
      case 'failed':
        return 'Processing failed';
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6 animate-slide-up">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Video className="w-6 h-6 text-muted-foreground" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h3 className="font-medium truncate">{fileName}</h3>
            {getStatusIcon()}
          </div>
          
          <p className={cn(
            "text-sm mb-3",
            status === 'failed' ? "text-destructive" : "text-muted-foreground"
          )}>
            {errorMessage || getStatusText()}
          </p>
          
          {(status === 'extracting' || status === 'analyzing') && (
            <>
              <Progress value={progress} className="h-2 mb-2" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Frame {currentFrame} of {totalFrames}</span>
                <span>{Math.round(progress)}%</span>
              </div>
            </>
          )}
          
          {status === 'completed' && (
            <div className="flex items-center gap-4 text-sm">
              <span className="text-muted-foreground">
                Processed {totalFrames} frames
              </span>
              <span className={cn(
                "font-medium",
                violationsFound > 0 ? "text-warning" : "text-success"
              )}>
                {violationsFound} violation{violationsFound !== 1 ? 's' : ''} detected
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}