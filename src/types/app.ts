// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export interface ProjektverwaltungKomplett {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    verantwortlicher_name?: string;
    projektname?: string;
    projektnummer?: string;
    beschreibung?: string;
    startdatum?: string; // Format: YYYY-MM-DD oder ISO String
    enddatum?: string; // Format: YYYY-MM-DD oder ISO String
    projektstatus?: 'planung' | 'in_bearbeitung' | 'pausiert' | 'abgeschlossen' | 'abgebrochen';
    budget?: number;
    prioritaet?: 'niedrig' | 'mittel' | 'hoch' | 'kritisch';
    aufgabentitel?: string;
    aufgabenbeschreibung?: string;
    aufgabe_zugewiesen_vorname?: string;
    aufgabe_zugewiesen_nachname?: string;
    aufgabe_prioritaet?: 'niedrig' | 'mittel' | 'hoch' | 'kritisch';
    faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    aufgabenstatus?: 'erledigt' | 'blockiert' | 'offen' | 'in_bearbeitung' | 'zur_pruefung';
    fortschritt?: number;
    bemerkungen?: string;
    dokumentname?: string;
    dokumentbeschreibung?: string;
    kategorie?: 'vertrag' | 'spezifikation' | 'protokoll' | 'praesentation' | 'bericht' | 'sonstiges';
    datei?: string;
    version?: string;
    erstellungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
  };
}

export const APP_IDS = {
  PROJEKTVERWALTUNG_KOMPLETT: '6968a87b2ebf2194325f780f',
} as const;

// Helper Types for creating new records
export type CreateProjektverwaltungKomplett = ProjektverwaltungKomplett['fields'];