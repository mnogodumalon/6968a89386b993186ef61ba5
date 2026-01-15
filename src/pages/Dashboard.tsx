import { useState, useEffect } from 'react';
import { LivingAppsService } from '@/services/livingAppsService';
import type { ProjektverwaltungKomplett } from '@/types/app';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { PlusCircle, FolderKanban, ListChecks, FileText, TrendingUp, TrendingDown, AlertCircle, CheckCircle2, Clock, User } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

// Status Mappings für bessere Lesbarkeit
const STATUS_LABELS: Record<string, string> = {
  planung: 'Planung',
  in_bearbeitung: 'In Bearbeitung',
  pausiert: 'Pausiert',
  abgeschlossen: 'Abgeschlossen',
  abgebrochen: 'Abgebrochen',
  offen: 'Offen',
  zur_pruefung: 'Zur Prüfung',
  erledigt: 'Erledigt',
  blockiert: 'Blockiert',
};

const PRIORITY_LABELS: Record<string, string> = {
  niedrig: 'Niedrig',
  mittel: 'Mittel',
  hoch: 'Hoch',
  kritisch: 'Kritisch',
};

// Badge-Varianten für Status
const getStatusBadgeVariant = (status?: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
  if (!status) return 'outline';
  if (status === 'abgeschlossen' || status === 'erledigt') return 'default';
  if (status === 'in_bearbeitung') return 'secondary';
  if (status === 'abgebrochen' || status === 'blockiert') return 'destructive';
  return 'outline';
};

// Badge-Varianten für Prioritäten
const getPriorityBadgeVariant = (priority?: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
  if (!priority) return 'outline';
  if (priority === 'kritisch') return 'destructive';
  if (priority === 'hoch') return 'secondary';
  return 'outline';
};

// Chart-Farben
const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function Dashboard() {
  const [projekte, setProjekte] = useState<ProjektverwaltungKomplett[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    projektname: '',
    projektnummer: '',
    beschreibung: '',
    startdatum: '',
    enddatum: '',
    projektstatus: 'planung',
    budget: '',
    prioritaet: 'mittel',
    verantwortlicher_vorname: '',
    verantwortlicher_nachname: '',
    verantwortlicher_rolle: '',
    verantwortlicher_email: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);
      const data = await LivingAppsService.getProjektverwaltungKomplett();
      setProjekte(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
      console.error('Fehler beim Laden:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateProject() {
    try {
      const fields: any = {
        projektname: formData.projektname,
        projektnummer: formData.projektnummer,
        beschreibung: formData.beschreibung,
        projektstatus: formData.projektstatus as any,
        prioritaet: formData.prioritaet as any,
      };

      // Optional: Datum nur hinzufügen wenn ausgefüllt
      if (formData.startdatum) {
        fields.startdatum = formData.startdatum;
      }
      if (formData.enddatum) {
        fields.enddatum = formData.enddatum;
      }
      if (formData.budget) {
        fields.budget = parseFloat(formData.budget);
      }

      // Verantwortlicher-Daten
      if (formData.verantwortlicher_vorname) {
        fields.verantwortlicher_vorname = formData.verantwortlicher_vorname;
      }
      if (formData.verantwortlicher_nachname) {
        fields.verantwortlicher_nachname = formData.verantwortlicher_nachname;
      }
      if (formData.verantwortlicher_rolle) {
        fields.verantwortlicher_rolle = formData.verantwortlicher_rolle;
      }
      if (formData.verantwortlicher_email) {
        fields.verantwortlicher_email = formData.verantwortlicher_email;
      }

      await LivingAppsService.createProjektverwaltungKomplettEntry(fields);

      // Reset Form
      setFormData({
        projektname: '',
        projektnummer: '',
        beschreibung: '',
        startdatum: '',
        enddatum: '',
        projektstatus: 'planung',
        budget: '',
        prioritaet: 'mittel',
        verantwortlicher_vorname: '',
        verantwortlicher_nachname: '',
        verantwortlicher_rolle: '',
        verantwortlicher_email: '',
      });

      setDialogOpen(false);
      await loadData(); // Daten neu laden
    } catch (err) {
      alert('Fehler beim Erstellen: ' + (err instanceof Error ? err.message : 'Unbekannter Fehler'));
    }
  }

  // KPI-Berechnungen
  const gesamtProjekte = projekte.length;
  const aktiveProjekte = projekte.filter(p => p.fields.projektstatus === 'in_bearbeitung').length;
  const abgeschlosseneProjekte = projekte.filter(p => p.fields.projektstatus === 'abgeschlossen').length;
  const gesamtBudget = projekte.reduce((sum, p) => sum + (p.fields.budget || 0), 0);

  // Chart-Daten: Projekte nach Status
  const statusChart = Object.entries(
    projekte.reduce((acc, p) => {
      const status = p.fields.projektstatus || 'unbekannt';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([status, count]) => ({
    name: STATUS_LABELS[status] || status,
    value: count,
  }));

  // Chart-Daten: Projekte nach Priorität
  const priorityChart = Object.entries(
    projekte.reduce((acc, p) => {
      const priority = p.fields.prioritaet || 'unbekannt';
      acc[priority] = (acc[priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([priority, count]) => ({
    name: PRIORITY_LABELS[priority] || priority,
    value: count,
  }));

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Lade Projekte...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Fehler beim Laden
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 mb-4">{error}</p>
            <Button onClick={loadData} variant="outline">
              Erneut versuchen
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Projektverwaltung</h1>
            <p className="text-gray-600 mt-1">Überblick über alle Projekte und Aufgaben</p>
          </div>

          {/* Neues Projekt Dialog */}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="gap-2">
                <PlusCircle className="h-5 w-5" />
                Neues Projekt
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Neues Projekt erstellen</DialogTitle>
                <DialogDescription>
                  Legen Sie ein neues Projekt mit allen wichtigen Informationen an.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                {/* Projektdaten */}
                <div className="space-y-2">
                  <Label htmlFor="projektname">Projektname *</Label>
                  <Input
                    id="projektname"
                    value={formData.projektname}
                    onChange={(e) => setFormData({ ...formData, projektname: e.target.value })}
                    placeholder="z.B. Website Relaunch"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="projektnummer">Projektnummer *</Label>
                  <Input
                    id="projektnummer"
                    value={formData.projektnummer}
                    onChange={(e) => setFormData({ ...formData, projektnummer: e.target.value })}
                    placeholder="z.B. PRJ-2025-001"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="beschreibung">Beschreibung</Label>
                  <Textarea
                    id="beschreibung"
                    value={formData.beschreibung}
                    onChange={(e) => setFormData({ ...formData, beschreibung: e.target.value })}
                    placeholder="Kurze Projektbeschreibung..."
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startdatum">Startdatum</Label>
                    <Input
                      id="startdatum"
                      type="date"
                      value={formData.startdatum}
                      onChange={(e) => setFormData({ ...formData, startdatum: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="enddatum">Enddatum</Label>
                    <Input
                      id="enddatum"
                      type="date"
                      value={formData.enddatum}
                      onChange={(e) => setFormData({ ...formData, enddatum: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="projektstatus">Status</Label>
                    <Select value={formData.projektstatus} onValueChange={(value) => setFormData({ ...formData, projektstatus: value })}>
                      <SelectTrigger>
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

                  <div className="space-y-2">
                    <Label htmlFor="prioritaet">Priorität</Label>
                    <Select value={formData.prioritaet} onValueChange={(value) => setFormData({ ...formData, prioritaet: value })}>
                      <SelectTrigger>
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

                <div className="space-y-2">
                  <Label htmlFor="budget">Budget (EUR)</Label>
                  <Input
                    id="budget"
                    type="number"
                    step="0.01"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                    placeholder="0.00"
                  />
                </div>

                {/* Verantwortlicher */}
                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold text-sm text-gray-700">Verantwortlicher</h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="vorname">Vorname</Label>
                      <Input
                        id="vorname"
                        value={formData.verantwortlicher_vorname}
                        onChange={(e) => setFormData({ ...formData, verantwortlicher_vorname: e.target.value })}
                        placeholder="Max"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="nachname">Nachname</Label>
                      <Input
                        id="nachname"
                        value={formData.verantwortlicher_nachname}
                        onChange={(e) => setFormData({ ...formData, verantwortlicher_nachname: e.target.value })}
                        placeholder="Mustermann"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rolle">Rolle/Position</Label>
                    <Input
                      id="rolle"
                      value={formData.verantwortlicher_rolle}
                      onChange={(e) => setFormData({ ...formData, verantwortlicher_rolle: e.target.value })}
                      placeholder="z.B. Projektleiter"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">E-Mail</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.verantwortlicher_email}
                      onChange={(e) => setFormData({ ...formData, verantwortlicher_email: e.target.value })}
                      placeholder="max.mustermann@example.com"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Abbrechen
                </Button>
                <Button
                  onClick={handleCreateProject}
                  disabled={!formData.projektname || !formData.projektnummer}
                >
                  Projekt erstellen
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">
                Gesamt Projekte
              </CardTitle>
              <FolderKanban className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{gesamtProjekte}</div>
              <p className="text-xs text-gray-500 mt-1">
                Alle Projekte im System
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">
                Aktive Projekte
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{aktiveProjekte}</div>
              <p className="text-xs text-gray-500 mt-1">
                In Bearbeitung
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">
                Abgeschlossen
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{abgeschlosseneProjekte}</div>
              <p className="text-xs text-gray-500 mt-1">
                Erfolgreich beendet
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">
                Gesamt Budget
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">
                {gesamtBudget.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Alle Projekte zusammen
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        {projekte.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Projekte nach Status</CardTitle>
                <CardDescription>Verteilung der Projektstatus</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={statusChart}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {statusChart.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Priority Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Projekte nach Priorität</CardTitle>
                <CardDescription>Verteilung der Prioritäten</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={priorityChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Projekt-Liste */}
        <Card>
          <CardHeader>
            <CardTitle>Alle Projekte</CardTitle>
            <CardDescription>Übersicht über alle angelegten Projekte</CardDescription>
          </CardHeader>
          <CardContent>
            {projekte.length === 0 ? (
              <div className="text-center py-12">
                <FolderKanban className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Noch keine Projekte vorhanden
                </h3>
                <p className="text-gray-600 mb-6">
                  Erstellen Sie Ihr erstes Projekt, um loszulegen.
                </p>
                <Button onClick={() => setDialogOpen(true)} className="gap-2">
                  <PlusCircle className="h-4 w-4" />
                  Erstes Projekt erstellen
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {projekte.map((projekt) => (
                  <div
                    key={projekt.record_id}
                    className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {projekt.fields.projektname || 'Unbenanntes Projekt'}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {projekt.fields.projektnummer || 'Keine Nummer'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant={getStatusBadgeVariant(projekt.fields.projektstatus)}>
                          {STATUS_LABELS[projekt.fields.projektstatus || ''] || 'Unbekannt'}
                        </Badge>
                        <Badge variant={getPriorityBadgeVariant(projekt.fields.prioritaet)}>
                          {PRIORITY_LABELS[projekt.fields.prioritaet || ''] || 'Keine Priorität'}
                        </Badge>
                      </div>
                    </div>

                    {projekt.fields.beschreibung && (
                      <p className="text-sm text-gray-700 mb-3">
                        {projekt.fields.beschreibung}
                      </p>
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      {projekt.fields.startdatum && (
                        <div>
                          <p className="text-gray-600 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Start
                          </p>
                          <p className="font-medium">
                            {format(new Date(projekt.fields.startdatum), 'dd.MM.yyyy', { locale: de })}
                          </p>
                        </div>
                      )}

                      {projekt.fields.enddatum && (
                        <div>
                          <p className="text-gray-600 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Ende
                          </p>
                          <p className="font-medium">
                            {format(new Date(projekt.fields.enddatum), 'dd.MM.yyyy', { locale: de })}
                          </p>
                        </div>
                      )}

                      {projekt.fields.budget !== undefined && (
                        <div>
                          <p className="text-gray-600">Budget</p>
                          <p className="font-medium">
                            {projekt.fields.budget.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
                          </p>
                        </div>
                      )}

                      {(projekt.fields.verantwortlicher_vorname || projekt.fields.verantwortlicher_nachname) && (
                        <div>
                          <p className="text-gray-600 flex items-center gap-1">
                            <User className="h-3 w-3" />
                            Verantwortlich
                          </p>
                          <p className="font-medium">
                            {[projekt.fields.verantwortlicher_vorname, projekt.fields.verantwortlicher_nachname]
                              .filter(Boolean)
                              .join(' ')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
