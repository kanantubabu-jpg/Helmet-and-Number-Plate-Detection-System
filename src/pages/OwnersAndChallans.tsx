import { useEffect, useState } from 'react';
import { getVehicleOwners, addVehicleOwner } from '@/lib/api';
import { VehicleOwner } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Users, Plus, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';

export default function OwnersAndChallans() {
  const [owners, setOwners] = useState<VehicleOwner[]>([]);
  const [plate, setPlate] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchOwners = async () => {
    setLoading(true);
    try {
      const data = await getVehicleOwners();
      setOwners(data);
    } catch (err) {
      toast({ title: 'Error', description: 'Could not load vehicle owners', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOwners();
  }, []);

  const handleAddOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim() || !name.trim()) {
      toast({ title: 'Validation Error', description: 'Please provide both plate number and owner name.', variant: 'destructive' });
      return;
    }

    try {
      await addVehicleOwner(plate, name, phone, email, address);
      setPlate('');
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      fetchOwners();
      toast({ title: 'Vehicle Owner Registered', description: `Registered owner ${name} for plate ${plate.toUpperCase()}.` });
    } catch (err) {
      toast({ title: 'Error', description: 'Could not register vehicle owner', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="p-2 gradient-primary rounded-lg">
              <Users className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Vehicle Owners Directory</h1>
              <p className="text-sm text-muted-foreground">RTO registry integration & license plate lookup</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Add Owner Form */}
          <Card className="border-primary/10 lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" />
                Register New Vehicle Owner
              </CardTitle>
              <CardDescription>
                Map vehicle registration number to owner contact profile
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddOwner} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="plate">License Plate Number *</Label>
                  <Input 
                    id="plate" 
                    placeholder="e.g. MH12DE1432" 
                    value={plate} 
                    onChange={e => setPlate(e.target.value)} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name *</Label>
                  <Input 
                    id="name" 
                    placeholder="e.g. Rajesh Kumar" 
                    value={name} 
                    onChange={e => setName(e.target.value)} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input 
                    id="phone" 
                    placeholder="+91 98765 43210" 
                    value={phone} 
                    onChange={e => setPhone(e.target.value)} 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="owner@example.com" 
                    value={email} 
                    onChange={e => setEmail(e.target.value)} 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input 
                    id="address" 
                    placeholder="Residential address" 
                    value={address} 
                    onChange={e => setAddress(e.target.value)} 
                  />
                </div>
                <Button type="submit" className="w-full gradient-primary text-primary-foreground">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Vehicle Owner
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Owners Directory List */}
          <Card className="border-primary/10 lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-primary" />
                Registered Vehicle Owners ({owners.length})
              </CardTitle>
              <CardDescription>
                Search and review verified owner records for automatic challan issuance
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="p-8 text-center text-muted-foreground">Loading owner directory...</div>
              ) : owners.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No vehicle owners registered yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plate</TableHead>
                        <TableHead>Owner Name</TableHead>
                        <TableHead>Contact Info</TableHead>
                        <TableHead>Address</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {owners.map(o => (
                        <TableRow key={o.id}>
                          <TableCell className="font-mono font-semibold text-primary">{o.plate_number}</TableCell>
                          <TableCell className="font-medium">{o.owner_name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            <div>{o.phone || '—'}</div>
                            <div>{o.email || ''}</div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                            {o.address || '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
