import { useEffect, useState } from 'react';
import { LivingAppsService } from '@/services/livingAppsService';
import type { ProjektverwaltungKomplett } from '@/types/app';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  FolderKanban,
  CheckCircle2,
  AlertCircle,
  Clock,
  TrendingUp,
  FileText,
  Plus,
  Calendar,
  Euro,
  Users
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { format, isAfter, isBefore, addDays } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

// Farben für Charts
const COLORS = {
  planung: '#3b82f6',
  in_bearbeitung: '#f59e0b',
  pausiert: '#6b7280',
  abgeschlossen: '#10b981',
  abgebrochen: '#ef4444',
  offen: '#3b82f6',
  blockiert: '#ef4444',
  zur_pruefung: '#8b5cf6',
  erledigt: '#10b981',
  niedrig: '#10b981',
  mittel: '#f59e0b',
  hoch: '#f97316',
  kritisch: '#ef4444'
};

interface ProjectStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalBudget: number;
  projectsByStatus: Array<{ name: string; value: number; color: string }>;
  tasksByStatus: Array<{ name: string; value: number; color: string }>;
  tasksByPriority: Array<{ name: string; value: number; color: string }>;
  upcomingDeadlines: Array<{ title: string; date: string; priority: string; project: string }>;
  documentsByCategory: Array<{ name: string; value: number }>;
}

export default function Dashboard() {
  const [records, setRecords] = useState<ProjektverwaltungKomplett[]>([]);
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State für neues Projekt
  const [formData, setFormData] = useState({
    projektname: '',
    projektnummer: '',
    beschreibung: '',
    verantwortlicher_name: '',
    startdatum: '',
    enddatum: '',
    budget: '',
    projektstatus: 'planung' as const,
    prioritaet: 'mittel' as const
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const data = await LivingAppsService.getProjektverwaltungKomplett();
      setRecords(data);
      calculateStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  }

  function calculateStats(data: ProjektverwaltungKomplett[]) {
    // Gruppiere Records nach Projekt (anhand projektnummer oder projektname)
    const projectsMap = new Map<string, ProjektverwaltungKomplett[]>();

    data.forEach(record => {
      const key = record.fields.projektnummer || record.fields.projektname || 'unbekannt';
      if (!projectsMap.has(key)) {
        projectsMap.set(key, []);
      }
      projectsMap.get(key)!.push(record);
    });

    // Berechne Projekt-Statistiken
    const projectStats = Array.from(projectsMap.values()).map(projectRecords => {
      // Nimm den ersten Record mit Projektinformationen
      const projectInfo = projectRecords.find(r => r.fields.projektname) || projectRecords[0];
      return {
        name: projectInfo.fields.projektname,
        status: projectInfo.fields.projektstatus,
        budget: projectInfo.fields.budget || 0,
        records: projectRecords
      };
    });

    const totalProjects = projectStats.length;
    const activeProjects = projectStats.filter(p =>
      p.status === 'in_bearbeitung' || p.status === 'planung'
    ).length;
    const completedProjects = projectStats.filter(p => p.status === 'abgeschlossen').length;
    const totalBudget = projectStats.reduce((sum, p) => sum + (p.budget || 0), 0);

    // Projekte nach Status
    const statusCounts = new Map<string, number>();
    projectStats.forEach(p => {
      if (p.status) {
        statusCounts.set(p.status, (statusCounts.get(p.status) || 0) + 1);
      }
    });

    const projectsByStatus = Array.from(statusCounts.entries()).map(([status, count]) => ({
      name: getStatusLabel(status),
      value: count,
      color: COLORS[status as keyof typeof COLORS] || '#6b7280'
    }));

    // Aufgaben nach Status
    const taskStatusCounts = new Map<string, number>();
    data.forEach(record => {
      if (record.fields.aufgabenstatus) {
        const status = record.fields.aufgabenstatus;
        taskStatusCounts.set(status, (taskStatusCounts.get(status) || 0) + 1);
      }
    });

    const tasksByStatus = Array.from(taskStatusCounts.entries()).map(([status, count]) => ({
      name: getStatusLabel(status),
      value: count,
      color: COLORS[status as keyof typeof COLORS] || '#6b7280'
    }));

    // Aufgaben nach Priorität
    const priorityCounts = new Map<string, number>();
    data.forEach(record => {
      if (record.fields.aufgabe_prioritaet) {
        const prio = record.fields.aufgabe_prioritaet;
        priorityCounts.set(prio, (priorityCounts.get(prio) || 0) + 1);
      }
    });

    const tasksByPriority = Array.from(priorityCounts.entries()).map(([prio, count]) => ({
      name: getPriorityLabel(prio),
      value: count,
      color: COLORS[prio as keyof typeof COLORS] || '#6b7280'
    }));

    // Anstehende Deadlines (nächste 14 Tage)
    const today = new Date();
    const twoWeeksLater = addDays(today, 14);

    const upcomingDeadlines = data
      .filter(record => {
        if (!record.fields.faelligkeitsdatum) return false;
        const deadline = new Date(record.fields.faelligkeitsdatum);
        return isAfter(deadline, today) && isBefore(deadline, twoWeeksLater);
      })
      .map(record => ({
        title: record.fields.aufgabentitel || 'Unbenannte Aufgabe',
        date: record.fields.faelligkeitsdatum!,
        priority: record.fields.aufgabe_prioritaet || 'mittel',
        project: record.fields.projektname || 'Unbekanntes Projekt'
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 5);

    // Dokumente nach Kategorie
    const docCategoryCounts = new Map<string, number>();
    data.forEach(record => {
      if (record.fields.kategorie) {
        const cat = record.fields.kategorie;
        docCategoryCounts.set(cat, (docCategoryCounts.get(cat) || 0) + 1);
      }
    });

    const documentsByCategory = Array.from(docCategoryCounts.entries()).map(([cat, count]) => ({
      name: getCategoryLabel(cat),
      value: count
    }));

    setStats({
      totalProjects,
      activeProjects,
      completedProjects,
      totalBudget,
      projectsByStatus,
      tasksByStatus,
      tasksByPriority,
      upcomingDeadlines,
      documentsByCategory
    });
  }

  function getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      planung: 'Planung',
      in_bearbeitung: 'In Bearbeitung',
      pausiert: 'Pausiert',
      abgeschlossen: 'Abgeschlossen',
      abgebrochen: 'Abgebrochen',
      offen: 'Offen',
      blockiert: 'Blockiert',
      erledigt: 'Erledigt',
      zur_pruefung: 'Zur Prüfung'
    };
    return labels[status] || status;
  }

  function getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      niedrig: 'Niedrig',
      mittel: 'Mittel',
      hoch: 'Hoch',
      kritisch: 'Kritisch'
    };
    return labels[priority] || priority;
  }

  function getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      vertrag: 'Vertrag',
      spezifikation: 'Spezifikation',
      protokoll: 'Protokoll',
      praesentation: 'Präsentation',
      bericht: 'Bericht',
      sonstiges: 'Sonstiges'
    };
    return labels[category] || category;
  }

  function getPriorityBadgeVariant(priority: string): "default" | "destructive" | "outline" | "secondary" {
    switch (priority) {
      case 'kritisch': return 'destructive';
      case 'hoch': return 'destructive';
      case 'mittel': return 'default';
      case 'niedrig': return 'secondary';
      default: return 'outline';
    }
  }

  async function handleCreateProject() {
    if (!formData.projektname || !formData.projektnummer) {
      toast.error("Bitte füllen Sie mindestens Projektname und Projektnummer aus.");
      return;
    }

    try {
      setIsSubmitting(true);

      await LivingAppsService.createProjektverwaltungKomplettEntry({
        projektname: formData.projektname,
        projektnummer: formData.projektnummer,
        beschreibung: formData.beschreibung || undefined,
        verantwortlicher_name: formData.verantwortlicher_name || undefined,
        startdatum: formData.startdatum || undefined,
        enddatum: formData.enddatum || undefined,
        budget: formData.budget ? parseFloat(formData.budget) : undefined,
        projektstatus: formData.projektstatus,
        prioritaet: formData.prioritaet
      });

      toast.success("Projekt wurde erfolgreich erstellt.");

      setIsDialogOpen(false);
      setFormData({
        projektname: '',
        projektnummer: '',
        beschreibung: '',
        verantwortlicher_name: '',
        startdatum: '',
        enddatum: '',
        budget: '',
        projektstatus: 'planung',
        prioritaet: 'mittel'
      });

      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Fehler beim Erstellen des Projekts');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Fehler beim Laden
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button onClick={loadData}>Erneut versuchen</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-muted-foreground">Keine Daten verfügbar</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Projektverwaltung</h1>
            <p className="text-muted-foreground">Übersicht über alle Projekte, Aufgaben und Dokumente</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Neues Projekt
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Neues Projekt erstellen</DialogTitle>
                <DialogDescription>
                  Geben Sie die grundlegenden Informationen für das neue Projekt ein.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="projektname">Projektname *</Label>
                  <Input
                    id="projektname"
                    value={formData.projektname}
                    onChange={(e) => setFormData({ ...formData, projektname: e.target.value })}
                    placeholder="z.B. Website Relaunch"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="projektnummer">Projektnummer *</Label>
                  <Input
                    id="projektnummer"
                    value={formData.projektnummer}
                    onChange={(e) => setFormData({ ...formData, projektnummer: e.target.value })}
                    placeholder="z.B. PRJ-2025-001"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="beschreibung">Projektbeschreibung</Label>
                  <Textarea
                    id="beschreibung"
                    value={formData.beschreibung}
                    onChange={(e) => setFormData({ ...formData, beschreibung: e.target.value })}
                    placeholder="Beschreiben Sie das Projekt..."
                    rows={3}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="verantwortlicher">Verantwortlicher</Label>
                  <Input
                    id="verantwortlicher"
                    value={formData.verantwortlicher_name}
                    onChange={(e) => setFormData({ ...formData, verantwortlicher_name: e.target.value })}
                    placeholder="z.B. Max Mustermann"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="startdatum">Startdatum</Label>
                    <Input
                      id="startdatum"
                      type="date"
                      value={formData.startdatum}
                      onChange={(e) => setFormData({ ...formData, startdatum: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="enddatum">Enddatum</Label>
                    <Input
                      id="enddatum"
                      type="date"
                      value={formData.enddatum}
                      onChange={(e) => setFormData({ ...formData, enddatum: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="budget">Budget (EUR)</Label>
                  <Input
                    id="budget"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                    placeholder="z.B. 50000"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="projektstatus">Projektstatus</Label>
                    <Select
                      value={formData.projektstatus}
                      onValueChange={(value) => setFormData({ ...formData, projektstatus: value as any })}
                    >
                      <SelectTrigger id="projektstatus">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="planung">Planung</SelectItem>
                        <SelectItem value="in_bearbeitung">In Bearbeitung</SelectItem>
                        <SelectItem value="pausiert">Pausiert</SelectItem>
                        <SelectItem value="abgeschlossen">Abgeschlossen</SelectItem>
                        <SelectItem value="abgebrochen">Abgebrochen</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="prioritaet">Priorität</Label>
                    <Select
                      value={formData.prioritaet}
                      onValueChange={(value) => setFormData({ ...formData, prioritaet: value as any })}
                    >
                      <SelectTrigger id="prioritaet">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="niedrig">Niedrig</SelectItem>
                        <SelectItem value="mittel">Mittel</SelectItem>
                        <SelectItem value="hoch">Hoch</SelectItem>
                        <SelectItem value="kritisch">Kritisch</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSubmitting}>
                  Abbrechen
                </Button>
                <Button onClick={handleCreateProject} disabled={isSubmitting}>
                  {isSubmitting ? 'Erstelle...' : 'Projekt erstellen'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gesamt Projekte</CardTitle>
              <FolderKanban className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalProjects}</div>
              <p className="text-xs text-muted-foreground">
                {stats.activeProjects} aktiv
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Abgeschlossen</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.completedProjects}</div>
              <p className="text-xs text-muted-foreground">
                {stats.totalProjects > 0 ? Math.round((stats.completedProjects / stats.totalProjects) * 100) : 0}% aller Projekte
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Gesamt Budget</CardTitle>
              <Euro className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Intl.NumberFormat('de-DE', {
                  style: 'currency',
                  currency: 'EUR',
                  maximumFractionDigits: 0
                }).format(stats.totalBudget)}
              </div>
              <p className="text-xs text-muted-foreground">
                Über alle Projekte
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Aufgaben</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.tasksByStatus.reduce((sum, t) => sum + t.value, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.tasksByStatus.find(t => t.name === 'Erledigt')?.value || 0} erledigt
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts Row */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Projekte nach Status */}
          {stats.projectsByStatus.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderKanban className="h-5 w-5" />
                  Projekte nach Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={stats.projectsByStatus}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {stats.projectsByStatus.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Aufgaben nach Status */}
          {stats.tasksByStatus.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5" />
                  Aufgaben nach Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.tasksByStatus}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6">
                      {stats.tasksByStatus.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Second Charts Row */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Aufgaben nach Priorität */}
          {stats.tasksByPriority.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Aufgaben nach Priorität
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.tasksByPriority} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={80} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#8884d8">
                      {stats.tasksByPriority.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Dokumente nach Kategorie */}
          {stats.documentsByCategory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Dokumente nach Kategorie
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.documentsByCategory} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={100} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Anstehende Deadlines */}
        {stats.upcomingDeadlines.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Anstehende Deadlines (nächste 14 Tage)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats.upcomingDeadlines.map((deadline, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold">{deadline.title}</h4>
                        <Badge variant={getPriorityBadgeVariant(deadline.priority)}>
                          {getPriorityLabel(deadline.priority)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{deadline.project}</p>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">
                        {format(new Date(deadline.date), 'dd.MM.yyyy', { locale: de })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State wenn keine Deadlines */}
        {stats.upcomingDeadlines.length === 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Anstehende Deadlines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Keine anstehenden Deadlines in den nächsten 14 Tagen
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State wenn keine Daten */}
        {records.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FolderKanban className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">Noch keine Projekte</h3>
              <p className="text-muted-foreground mb-6 text-center max-w-md">
                Erstellen Sie Ihr erstes Projekt, um mit der Verwaltung zu beginnen.
              </p>
              <Button onClick={() => setIsDialogOpen(true)} size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Erstes Projekt erstellen
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
