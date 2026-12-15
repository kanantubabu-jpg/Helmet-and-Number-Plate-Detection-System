import { useEffect, useState, useCallback } from 'react';
import { getChallans, updateChallan } from '@/lib/api';
import { Challan } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, CheckCircle2, FileText, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';

export default function Challans() {
  const [challans, setChallans] = useState<Challan[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterPaid, setFilterPaid] = useState<'all' | 'paid' | 'unpaid'>('all');
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchChallans = useCallback(async () => {
    setLoading(true);
    try {
      const filters: { paid?: boolean } = {};
      if (filterPaid === 'paid') filters.paid = true;
      if (filterPaid === 'unpaid') filters.paid = false;
      const data = await getChallans(filters);
      setChallans(data);
    } catch (err) {
      toast({ title: 'Error', description: 'Could not load traffic challans', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [filterPaid, toast]);

  useEffect(() => {
    fetchChallans();
  }, [fetchChallans]);

  const markPaid = async (id: string) => {
    try {
      await updateChallan(id, { paid: true });
      fetchChallans();
      toast({ title: 'Payment Recorded', description: `Challan ${id} marked as paid.` });
    } catch (err) {
      toast({ title: 'Error', description: 'Could not update payment status', variant: 'destructive' });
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
              <FileText className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Traffic Challans</h1>
              <p className="text-sm text-muted-foreground">Manage and track violation penalty notices</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <Card className="border-primary/10">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  Issued Challans Registry
                </CardTitle>
                <CardDescription>
                  Filter and review traffic violation payment receipts
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant={filterPaid === 'all' ? 'default' : 'outline'} size="sm" onClick={() => setFilterPaid('all')}>
                  All ({challans.length})
                </Button>
                <Button variant={filterPaid === 'unpaid' ? 'default' : 'outline'} size="sm" onClick={() => setFilterPaid('unpaid')}>
                  Unpaid
                </Button>
                <Button variant={filterPaid === 'paid' ? 'default' : 'outline'} size="sm" onClick={() => setFilterPaid('paid')}>
                  Paid
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="p-8 text-center text-muted-foreground">Loading challans...</div>
            ) : challans.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No challans found in registry.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Challan ID</TableHead>
                      <TableHead>Plate Number</TableHead>
                      <TableHead>Owner Name</TableHead>
                      <TableHead>Penalty Amount</TableHead>
                      <TableHead>Issued Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {challans.map(c => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono text-xs font-semibold">{c.id}</TableCell>
                        <TableCell className="font-semibold">{c.plate_number || c.violation?.plate_number || '—'}</TableCell>
                        <TableCell>{c.owner?.owner_name || 'Unregistered Owner'}</TableCell>
                        <TableCell className="font-medium">{c.amount} {c.currency}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{new Date(c.issued_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          {c.paid ? (
                            <Badge variant="outline" className="border-success/30 text-success bg-success/5">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Paid
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-warning/30 text-warning bg-warning/5">
                              Unpaid
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {!c.paid && (
                              <Button size="sm" className="gradient-primary text-primary-foreground text-xs" onClick={() => markPaid(c.id)}>
                                Mark Paid
                              </Button>
                            )}
                            <Button size="sm" variant="outline" className="text-xs">
                              <Download className="w-3.5 h-3.5 mr-1" />
                              Receipt
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
