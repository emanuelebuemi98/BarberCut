BEGIN;
SET LOCAL lock_timeout = '5s';

-- Le prenotazioni restano gestibili dal browser originale, senza link privati.
ALTER TABLE "appuntamenti"
  DROP CONSTRAINT "appuntamenti_accesso_completo",
  DROP COLUMN "telefono",
  DROP COLUMN "impronta_token",
  DROP COLUMN "scadenza_accesso";
ALTER TABLE "appuntamenti" RENAME COLUMN "impronta_browser" TO "impronta_sessione_cliente";
CREATE INDEX "appuntamenti_impronta_sessione_cliente_stato_fine_idx"
  ON "appuntamenti" ("impronta_sessione_cliente", "stato", "fine");

-- Il riposo storico continua ad agire, ma fa parte della configurazione degli orari.
UPDATE "indicazioni_barbieri"
SET "orari" = jsonb_set("orari", '{dayOff}', to_jsonb("giorno_libero"))
WHERE "giorno_libero" IS NOT NULL;
ALTER TABLE "indicazioni_barbieri" DROP COLUMN "giorno_libero";

COMMIT;
