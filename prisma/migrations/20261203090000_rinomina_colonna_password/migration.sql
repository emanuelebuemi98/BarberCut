-- Cambia solo il nome della colonna: gli hash esistenti restano invariati.
ALTER TABLE "utenti" RENAME COLUMN "impronta_codice" TO "password";
