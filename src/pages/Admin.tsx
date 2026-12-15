import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Shield, Users, Bell, Settings, ArrowLeft, Mail, MessageSquare, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { LiveViolationCounter } from '@/components/LiveViolationCounter';
import { getUsers, getAdminSettings, saveAdminSettings } from '@/lib/api';
import { UserProfile } from '@/types';

const Admin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [alertEmail, setAlertEmail] = useState('');
  const [alertPhone, setAlertPhone] = useState('');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);
  const [speedThreshold, setSpeedThreshold] = useState('60');
  const [confidenceThreshold, setConfidenceThreshold] = useState('70');
  const [isSaving, setIsSaving] = useState(false);
  const [recentUsers, setRecentUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    const loadSettingsAndUsers = async () => {
      const settings = getAdminSettings();
      setAlertEmail(settings.alertEmail || '');
      setAlertPhone(settings.alertPhone || '');
      setEmailAlerts(settings.emailAlerts ?? true);
      setSmsAlerts(settings.smsAlerts ?? false);
      setSpeedThreshold(settings.speedThreshold || '60');
      setConfidenceThreshold(settings.confidenceThreshold || '70');

      const users = await getUsers();
      setRecentUsers(users);
    };

    loadSettingsAndUsers();
  }, []);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    saveAdminSettings({
      alertEmail,
      alertPhone,
      emailAlerts,
      smsAlerts,
      speedThreshold,
      confidenceThreshold,
    });
    
    toast({
      title: 'Settings Saved',
      description: 'Admin settings have been updated successfully.',
    });
    setIsSaving(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="p-2 gradient-primary rounded-lg">
                <Shield className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Admin Panel</h1>
                <p className="text-sm text-muted-foreground">System configuration & monitoring</p>
              </div>
            </div>
            <Badge variant="outline" className="border-primary/30 text-primary">
              <Zap className="w-3 h-3 mr-1" />
              Admin Mode
            </Badge>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Live Counter */}
        <LiveViolationCounter />

        <Tabs defaultValue="notifications" className="space-y-6">
          <TabsList className="grid w-full max-w-lg grid-cols-3 mx-auto">
            <TabsTrigger value="notifications" className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              <span className="hidden sm:inline">Alerts</span>
            </TabsTrigger>
            <TabsTrigger value="detection" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Detection</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
          </TabsList>

          {/* Notification Settings */}
          <TabsContent value="notifications" className="space-y-6">
            <Card className="border-primary/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5 text-primary" />
                  Email Alerts
                </CardTitle>
                <CardDescription>
                  Configure email dispatch for critical violation notifications
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="email-toggle">Enable email alerts</Label>
                  <Switch
                    id="email-toggle"
                    checked={emailAlerts}
                    onCheckedChange={setEmailAlerts}
                  />
                </div>
                {emailAlerts && (
                  <div className="space-y-2 animate-slide-up">
                    <Label htmlFor="alert-email">Notification email</Label>
                    <Input
                      id="alert-email"
                      type="email"
                      placeholder="admin@helmets.com"
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-accent/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-accent" />
                  SMS Notifications
                </CardTitle>
                <CardDescription>
                  Configure instant SMS notifications for high confidence violations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sms-toggle">Enable SMS alerts</Label>
                  <Switch
                    id="sms-toggle"
                    checked={smsAlerts}
                    onCheckedChange={setSmsAlerts}
                  />
                </div>
                {smsAlerts && (
                  <div className="space-y-2 animate-slide-up">
                    <Label htmlFor="alert-phone">Phone number</Label>
                    <Input
                      id="alert-phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={alertPhone}
                      onChange={(e) => setAlertPhone(e.target.value)}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Button onClick={handleSaveSettings} disabled={isSaving} className="w-full gradient-primary text-primary-foreground">
              {isSaving ? 'Saving...' : 'Save Alert Settings'}
            </Button>
          </TabsContent>

          {/* Detection Settings */}
          <TabsContent value="detection" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-warning" />
                  Speed & Detection Sensitivity
                </CardTitle>
                <CardDescription>
                  Configure speed estimation and AI confidence filter thresholds
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="speed-threshold">Speed threshold (km/h)</Label>
                  <Input
                    id="speed-threshold"
                    type="number"
                    value={speedThreshold}
                    onChange={(e) => setSpeedThreshold(e.target.value)}
                    min="0"
                    max="200"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confidence-threshold">Minimum confidence (%)</Label>
                  <Input
                    id="confidence-threshold"
                    type="number"
                    value={confidenceThreshold}
                    onChange={(e) => setConfidenceThreshold(e.target.value)}
                    min="0"
                    max="100"
                  />
                </div>
              </CardContent>
            </Card>

            <Button onClick={handleSaveSettings} disabled={isSaving} className="w-full">
              {isSaving ? 'Saving...' : 'Save Detection Settings'}
            </Button>
          </TabsContent>

          {/* User Management */}
          <TabsContent value="users" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  System Administrators & Officers
                </CardTitle>
                <CardDescription>
                  Users registered for local platform management
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recentUsers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No users found</p>
                ) : (
                  <div className="space-y-3">
                    {recentUsers.map((profile) => (
                      <div
                        key={profile.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                            <Users className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {profile.full_name || 'Unnamed User'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {profile.email} • Joined {new Date(profile.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Badge variant="secondary" className="capitalize">{profile.role}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Admin;
