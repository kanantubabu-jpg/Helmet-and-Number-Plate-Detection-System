import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Sun, Moon } from 'lucide-react';

interface DayNightChartProps {
  byHour: { hour: number; count: number }[];
}

export function DayNightChart({ byHour }: DayNightChartProps) {
  // Split into day (6-18) and night (18-6)
  const dayHours = byHour.filter(h => h.hour >= 6 && h.hour < 18);
  const nightHours = byHour.filter(h => h.hour < 6 || h.hour >= 18);
  
  const dayTotal = dayHours.reduce((sum, h) => sum + h.count, 0);
  const nightTotal = nightHours.reduce((sum, h) => sum + h.count, 0);
  const total = dayTotal + nightTotal;

  const chartData = byHour.map(h => ({
    hour: `${h.hour.toString().padStart(2, '0')}:00`,
    count: h.count,
    isDay: h.hour >= 6 && h.hour < 18,
  }));

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sun className="w-5 h-5 text-warning" />
          <span>/</span>
          <Moon className="w-5 h-5 text-primary" />
          Day vs Night Comparison
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary bars */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-gradient-to-br from-warning/20 to-warning/5 border border-warning/20 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Sun className="w-4 h-4 text-warning" />
              <span className="text-sm font-medium">Day (6AM–6PM)</span>
            </div>
            <p className="text-2xl font-bold">{dayTotal}</p>
            <div className="w-full bg-muted rounded-full h-1.5 mt-2">
              <div
                className="bg-warning h-1.5 rounded-full transition-all duration-700"
                style={{ width: total > 0 ? `${(dayTotal / total) * 100}%` : '0%' }}
              />
            </div>
          </div>
          <div className="rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Moon className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Night (6PM–6AM)</span>
            </div>
            <p className="text-2xl font-bold">{nightTotal}</p>
            <div className="w-full bg-muted rounded-full h-1.5 mt-2">
              <div
                className="bg-primary h-1.5 rounded-full transition-all duration-700"
                style={{ width: total > 0 ? `${(nightTotal / total) * 100}%` : '0%' }}
              />
            </div>
          </div>
        </div>

        {/* Hourly chart */}
        {total > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 10 }}
                interval={2}
              />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar
                dataKey="count"
                radius={[3, 3, 0, 0]}
                fill="hsl(var(--primary))"
                // Color bars by day/night
                shape={(props: any) => {
                  const { x, y, width, height, payload } = props;
                  const fill = payload.isDay ? 'hsl(var(--warning))' : 'hsl(var(--primary))';
                  return <rect x={x} y={y} width={width} height={height} fill={fill} rx={3} />;
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
            No data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}
