import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, Zap, TrendingUp, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getViolations } from '@/lib/api';
import { defaultLocalStrategy } from '@/strategies/LocalDataStrategy';

export function LiveViolationCounter() {
  const [count, setCount] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [, setIsAnimating] = useState(false);
  const [flashCard, setFlashCard] = useState<string | null>(null);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchCounts = useCallback(async () => {
    try {
      const violations = await getViolations();
      const todayStart = new Date(new Date().setHours(0, 0, 0, 0)).getTime();

      setCount(violations.length);
      setTodayCount(violations.filter(v => new Date(v.created_at).getTime() >= todayStart).length);
      setConfirmedCount(violations.filter(v => v.review_status === 'confirmed').length);
      setPendingCount(violations.filter(v => v.review_status === 'pending').length);
    } catch (error) {
      console.error('Error fetching counts:', error);
    }
  }, []);

  const triggerAnimation = (card: string) => {
    setIsAnimating(true);
    setFlashCard(card);
    if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
    animationTimeoutRef.current = setTimeout(() => {
      setIsAnimating(false);
      setFlashCard(null);
    }, 1200);
  };

  useEffect(() => {
    fetchCounts();

    const unsubscribe = defaultLocalStrategy.subscribeViolations(() => {
      fetchCounts();
      triggerAnimation('total');
    });

    return () => {
      unsubscribe();
      if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
    };
  }, [fetchCounts]);

  const counters = [
    {
      key: 'total',
      label: 'Total Violations',
      value: count,
      icon: AlertTriangle,
      gradient: 'from-destructive/20 to-destructive/5',
      iconColor: 'text-destructive',
      border: 'border-destructive/20',
      flashBg: 'shadow-destructive/30',
    },
    {
      key: 'today',
      label: "Today's Detections",
      value: todayCount,
      icon: Zap,
      gradient: 'from-warning/20 to-warning/5',
      iconColor: 'text-warning',
      border: 'border-warning/20',
      flashBg: 'shadow-warning/30',
    },
    {
      key: 'confirmed',
      label: 'Confirmed',
      value: confirmedCount,
      icon: Shield,
      gradient: 'from-success/20 to-success/5',
      iconColor: 'text-success',
      border: 'border-success/20',
      flashBg: 'shadow-success/30',
    },
    {
      key: 'pending',
      label: 'Pending Review',
      value: pendingCount,
      icon: TrendingUp,
      gradient: 'from-primary/20 to-primary/5',
      iconColor: 'text-primary',
      border: 'border-primary/20',
      flashBg: 'shadow-primary/30',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {counters.map((item) => {
        const isFlashing = flashCard === item.key;
        return (
          <Card
            key={item.key}
            className={cn(
              "overflow-hidden transition-all duration-500 border",
              item.border,
              isFlashing && `scale-[1.03] shadow-lg ${item.flashBg}`
            )}
          >
            <CardContent className={cn(
              "p-5 bg-gradient-to-br",
              item.gradient
            )}>
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center bg-card/80 backdrop-blur-sm transition-all duration-300",
                  isFlashing && "animate-bounce"
                )}>
                  <item.icon className={cn("w-5 h-5", item.iconColor)} />
                </div>
                <div>
                  <p className={cn(
                    "text-2xl font-bold tabular-nums transition-all duration-300",
                    isFlashing && "scale-110"
                  )}>
                    {item.value}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
