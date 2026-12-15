import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { AlertTriangle, CheckCircle2, Clock, XCircle, TrendingUp, MapPin, Gauge } from 'lucide-react';
import { getViolationStats } from '@/lib/api';
import { DayNightChart } from './DayNightChart';
import { cn } from '@/lib/utils';

interface AnalyticsDashboardProps {
  refreshTrigger?: number;
}

export function AnalyticsDashboard({ refreshTrigger }: AnalyticsDashboardProps) {
  const [stats, setStats] = useState<{
    total: number;
    pending: number;
    confirmed: number;
    rejected: number;
    byLocation: { name: string; count: number }[];
    byDate: { date: string; count: number }[];
    byHour: { hour: number; count: number }[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await getViolationStats();
        setStats(data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStats();
  }, [refreshTrigger]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-80 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    { 
      label: 'Total Violations', 
      value: stats.total, 
      icon: AlertTriangle, 
      gradient: 'from-warning/20 to-warning/5',
      iconBg: 'bg-warning/15',
      color: 'text-warning',
    },
    { 
      label: 'Pending Review', 
      value: stats.pending, 
      icon: Clock, 
      gradient: 'from-primary/20 to-primary/5',
      iconBg: 'bg-primary/15',
      color: 'text-primary',
    },
    { 
      label: 'Confirmed', 
      value: stats.confirmed, 
      icon: CheckCircle2, 
      gradient: 'from-success/20 to-success/5',
      iconBg: 'bg-success/15',
      color: 'text-success',
    },
    { 
      label: 'Rejected', 
      value: stats.rejected, 
      icon: XCircle, 
      gradient: 'from-muted-foreground/10 to-muted/5',
      iconBg: 'bg-muted',
      color: 'text-muted-foreground',
    },
  ];

  const pieData = [
    { name: 'Pending', value: stats.pending, color: 'hsl(var(--primary))' },
    { name: 'Confirmed', value: stats.confirmed, color: 'hsl(var(--success))' },
    { name: 'Rejected', value: stats.rejected, color: 'hsl(var(--muted-foreground))' },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <Card
            key={stat.label}
            className="overflow-hidden card-hover animate-fade-in"
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <CardContent className={cn("p-6 bg-gradient-to-br", stat.gradient)}>
              <div className="flex items-center gap-4">
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", stat.iconBg)}>
                  <stat.icon className={cn("w-6 h-6", stat.color)} />
                </div>
                <div>
                  <p className="text-3xl font-bold animate-count-up">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Day/Night Comparison */}
        <DayNightChart byHour={stats.byHour} />

        {/* Violations by Location */}
        <Card className="card-hover">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              Violations by Location
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.byLocation.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                No location data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.byLocation} layout="vertical">
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Violations Over Time */}
        <Card className="card-hover">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Violations Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.byDate.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                No trend data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={stats.byDate}>
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  />
                  <YAxis />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                    labelFormatter={(value) => new Date(value).toLocaleDateString()}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="count" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                    activeDot={{ r: 6, fill: 'hsl(var(--accent))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Review Status */}
        <Card className="card-hover">
          <CardHeader>
            <CardTitle>Review Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                No status data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Speed Analysis Info Card */}
      <Card className="border-warning/20 bg-gradient-to-br from-warning/5 to-transparent">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-warning/15 flex items-center justify-center shrink-0">
              <Gauge className="w-6 h-6 text-warning" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Speed-Based Analysis</h3>
              <p className="text-sm text-muted-foreground">
                AI now estimates vehicle speed from video frames. High-speed violations (&gt;60 km/h) are flagged 
                with higher priority. Speed data is included in the violation details and exports.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
