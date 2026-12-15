import { useState, useEffect, useRef, useCallback } from 'react';
import { Violation, Location } from '@/types';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Search, CalendarIcon, X, Download, Trash2, CheckSquare, Square } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { ViolationCard } from './ViolationCard';
import { getViolations, getLocations, deleteViolation, deleteViolations } from '@/lib/api';
import { exportViolationsToExcel } from '@/lib/excel-export';
import { useToast } from '@/hooks/use-toast';
import { defaultLocalStrategy } from '@/strategies/LocalDataStrategy';

interface ViolationGalleryProps {
  refreshTrigger?: number;
}

export function ViolationGallery({ refreshTrigger }: ViolationGalleryProps) {
  const [violations, setViolations] = useState<Violation[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deletedItemsRef = useRef<Violation[]>([]);
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filters, setFilters] = useState({
    location_id: '',
    review_status: '',
    plate_search: '',
    date_from: undefined as Date | undefined,
    date_to: undefined as Date | undefined
  });
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [violationsData, locationsData] = await Promise.all([
        getViolations({
          location_id: filters.location_id || undefined,
          review_status: filters.review_status || undefined,
          plate_search: filters.plate_search || undefined,
          date_from: filters.date_from?.toISOString(),
          date_to: filters.date_to?.toISOString()
        }),
        getLocations()
      ]);
      setViolations(violationsData);
      setLocations(locationsData);
    } catch (error) {
      toast({
        title: 'Error loading data',
        description: 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchData();
    const unsubscribe = defaultLocalStrategy.subscribeViolations(() => {
      fetchData();
    });
    return () => unsubscribe();
  }, [fetchData, refreshTrigger]);

  const clearFilters = () => {
    setFilters({
      location_id: '',
      review_status: '',
      plate_search: '',
      date_from: undefined,
      date_to: undefined
    });
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(violations.map(v => v.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setIsSelectionMode(false);
  };

  const handleUndo = () => {
    if (deletedItemsRef.current.length > 0) {
      setViolations(prev => [...deletedItemsRef.current, ...prev]);
      deletedItemsRef.current = [];
      if (undoTimeoutRef.current) {
        clearTimeout(undoTimeoutRef.current);
        undoTimeoutRef.current = null;
      }
      toast({
        title: "Restored",
        description: "Violations have been restored.",
      });
    }
  };

  const performActualDelete = async (ids: string[]) => {
    try {
      await deleteViolations(ids);
    } catch (error) {
      console.error('Error deleting violations:', error);
    }
    deletedItemsRef.current = [];
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    
    setIsDeleting(true);
    const idsToDelete = Array.from(selectedIds);
    const itemsToDelete = violations.filter(v => selectedIds.has(v.id));
    
    deletedItemsRef.current = itemsToDelete;
    setViolations(prev => prev.filter(v => !selectedIds.has(v.id)));
    setSelectedIds(new Set());
    setIsSelectionMode(false);
    setIsDeleting(false);
    
    toast({
      title: `Deleted ${idsToDelete.length} violation${idsToDelete.length > 1 ? 's' : ''}`,
      description: "Click undo to restore.",
      action: (
        <Button variant="outline" size="sm" onClick={handleUndo}>
          Undo
        </Button>
      ),
    });
    
    undoTimeoutRef.current = setTimeout(() => {
      performActualDelete(idsToDelete);
    }, 4000);
  };

  const handleSingleDelete = (violation: Violation) => {
    deletedItemsRef.current = [violation];
    setViolations(prev => prev.filter(v => v.id !== violation.id));
    
    toast({
      title: "Violation deleted",
      description: "Click undo to restore.",
      action: (
        <Button variant="outline" size="sm" onClick={handleUndo}>
          Undo
        </Button>
      ),
    });
    
    undoTimeoutRef.current = setTimeout(() => {
      performActualDelete([violation.id]);
    }, 4000);
  };

  const hasActiveFilters = filters.location_id || filters.review_status || 
    filters.plate_search || filters.date_from || filters.date_to;

  const handleExport = () => {
    if (violations.length === 0) {
      toast({
        title: 'No data to export',
        description: 'There are no violations to export.',
        variant: 'destructive'
      });
      return;
    }
    exportViolationsToExcel(violations);
    toast({
      title: 'Export complete',
      description: `Exported ${violations.length} violations to Excel.`
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by plate number..."
            value={filters.plate_search}
            onChange={(e) => setFilters(f => ({ ...f, plate_search: e.target.value }))}
            className="pl-10"
          />
        </div>
        
        <Select 
          value={filters.location_id || "all"} 
          onValueChange={(v) => setFilters(f => ({ ...f, location_id: v === "all" ? "" : v }))}
        >
          <SelectTrigger className="w-full lg:w-48">
            <SelectValue placeholder="All locations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All locations</SelectItem>
            {locations.filter(loc => loc.id).map(loc => (
              <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        <Select 
          value={filters.review_status || "all"} 
          onValueChange={(v) => setFilters(f => ({ ...f, review_status: v === "all" ? "" : v }))}
        >
          <SelectTrigger className="w-full lg:w-40">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn(
              "w-full lg:w-48 justify-start text-left font-normal",
              !filters.date_from && "text-muted-foreground"
            )}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.date_from ? format(filters.date_from, 'PPP') : 'From date'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.date_from}
              onSelect={(date) => setFilters(f => ({ ...f, date_from: date }))}
              initialFocus
            />
          </PopoverContent>
        </Popover>
        
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn(
              "w-full lg:w-48 justify-start text-left font-normal",
              !filters.date_to && "text-muted-foreground"
            )}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.date_to ? format(filters.date_to, 'PPP') : 'To date'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.date_to}
              onSelect={(date) => setFilters(f => ({ ...f, date_to: date }))}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
      
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            {violations.length} violation{violations.length !== 1 ? 's' : ''} found
          </span>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="w-4 h-4 mr-1" />
              Clear filters
            </Button>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {isSelectionMode ? (
            <>
              <Button variant="ghost" size="sm" onClick={selectAll}>
                <CheckSquare className="w-4 h-4 mr-1" />
                Select All
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
              {selectedIds.size > 0 && (
                <Button 
                  variant="destructive" 
                  size="sm" 
                  onClick={handleBulkDelete}
                  disabled={isDeleting}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Delete ({selectedIds.size})
                </Button>
              )}
            </>
          ) : (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsSelectionMode(true)}
              disabled={violations.length === 0}
            >
              <Square className="w-4 h-4 mr-1" />
              Select
            </Button>
          )}
          
          <Button onClick={handleExport} variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>
      
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : violations.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-muted-foreground">No violations found</p>
          {hasActiveFilters && (
            <Button variant="link" onClick={clearFilters}>Clear filters</Button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {violations.map(violation => (
            <ViolationCard 
              key={violation.id} 
              violation={violation}
              isSelectionMode={isSelectionMode}
              isSelected={selectedIds.has(violation.id)}
              onToggleSelect={() => toggleSelection(violation.id)}
              onUpdate={() => handleSingleDelete(violation)}
              onRefresh={fetchData}
            />
          ))}
        </div>
      )}
    </div>
  );
}