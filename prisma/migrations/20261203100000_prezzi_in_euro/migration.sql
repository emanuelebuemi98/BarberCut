BEGIN;
SET LOCAL lock_timeout = '5s';

-- I prezzi precedenti sono in centesimi; il listino e lo storico passano entrambi in euro.
ALTER TABLE "indicazioni_barbieri"
  ALTER COLUMN "prezzo_capelli" TYPE NUMERIC(12,2) USING ("prezzo_capelli"::numeric / 100),
  ALTER COLUMN "prezzo_barba" TYPE NUMERIC(12,2) USING ("prezzo_barba"::numeric / 100),
  ALTER COLUMN "prezzo_capelli_e_barba" TYPE NUMERIC(12,2) USING ("prezzo_capelli_e_barba"::numeric / 100),
  ALTER COLUMN "prezzo_shampoo" TYPE NUMERIC(12,2) USING ("prezzo_shampoo"::numeric / 100),
  ADD CONSTRAINT "indicazioni_barbieri_prezzi_validi" CHECK (
    "prezzo_capelli" <> 'NaN'::numeric AND "prezzo_barba" <> 'NaN'::numeric
    AND "prezzo_capelli_e_barba" <> 'NaN'::numeric AND "prezzo_shampoo" <> 'NaN'::numeric
  );

ALTER TABLE "appuntamenti"
  ALTER COLUMN "prezzo" TYPE NUMERIC(12,2) USING ("prezzo"::numeric / 100),
  ADD CONSTRAINT "appuntamenti_prezzo_valido" CHECK ("prezzo" <> 'NaN'::numeric);

COMMIT;
