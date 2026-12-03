BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE "Appointment", "Barber", "WeeklySlot", "WeeklyPause", "Absence", "Contact", "PhoneIdentity", "GuestAccess" IN ACCESS EXCLUSIVE MODE;

ALTER TABLE "Barber" ADD COLUMN "schedule" JSONB NOT NULL DEFAULT '{"slots":[],"pauses":[],"absences":[]}';
ALTER TABLE "Appointment" ADD COLUMN "firstName" TEXT, ADD COLUMN "lastName" TEXT, ADD COLUMN "phone" TEXT;

UPDATE "Barber" AS b
SET "schedule" = jsonb_build_object(
    'slots', COALESCE((SELECT jsonb_agg(jsonb_build_object('weekday', s."weekday", 'startMinute', s."startMinute", 'endMinute', s."endMinute") ORDER BY s."weekday", s."startMinute", s."endMinute")
        FROM "WeeklySlot" AS s WHERE s."barberId" = b."id"), '[]'::jsonb),
    'pauses', COALESCE((SELECT jsonb_agg(jsonb_build_object('weekday', p."weekday", 'startMinute', p."startMinute", 'endMinute', p."endMinute") ORDER BY p."weekday", p."startMinute", p."endMinute")
        FROM "WeeklyPause" AS p WHERE p."barberId" = b."id"), '[]'::jsonb),
    'absences', COALESCE((SELECT jsonb_agg(jsonb_build_object('startDate', a."startDate", 'endDate', a."endDate") ORDER BY a."startDate", a."endDate")
        FROM "Absence" AS a WHERE a."barberId" = b."id"), '[]'::jsonb)
);

UPDATE "Appointment" AS a
SET "firstName" = c."firstName", "lastName" = c."lastName", "phone" = p."number"
FROM "Contact" AS c JOIN "PhoneIdentity" AS p ON p."id" = c."phoneId"
WHERE a."contactId" = c."id" AND a."barberId" = c."barberId" AND a."phoneId" = p."id";

DO $$
BEGIN
    IF EXISTS (SELECT FROM "Contact" AS c WHERE NOT EXISTS (SELECT FROM "Appointment" AS a WHERE a."contactId" = c."id")) THEN
        RAISE EXCEPTION 'Migrazione interrotta: esistono contatti senza appuntamenti.';
    END IF;
    IF EXISTS (SELECT FROM "Appointment" WHERE "firstName" IS NULL OR "lastName" IS NULL OR "phone" IS NULL OR "phone" !~ '^\+[1-9][0-9]{1,14}$') THEN
        RAISE EXCEPTION 'Migrazione interrotta: recapiti mancanti o non normalizzati.';
    END IF;
    IF EXISTS (SELECT FROM "Barber" WHERE jsonb_array_length("schedule"->'slots') > 336 OR jsonb_array_length("schedule"->'pauses') > 100 OR jsonb_array_length("schedule"->'absences') > 100) THEN
        RAISE EXCEPTION 'Migrazione interrotta: configurazione orari oltre i limiti supportati.';
    END IF;
END $$;

ALTER TABLE "Appointment" ALTER COLUMN "firstName" SET NOT NULL, ALTER COLUMN "lastName" SET NOT NULL, ALTER COLUMN "phone" SET NOT NULL;
ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_phoneId_fkey", DROP CONSTRAINT "Appointment_contactId_barberId_phoneId_fkey";
ALTER TABLE "Appointment" DROP COLUMN "phoneId", DROP COLUMN "contactId";
CREATE INDEX "Appointment_phone_status_end_idx" ON "Appointment"("phone", "status", "end");

ALTER TABLE "Appointment" ADD COLUMN impronta_browser TEXT, ADD COLUMN impronta_token TEXT, ADD COLUMN scadenza_accesso TIMESTAMPTZ(3);
UPDATE "Appointment" AS a
SET impronta_browser = g."browserHash", impronta_token = g."tokenHash", scadenza_accesso = g."expiresAt"
FROM "GuestAccess" AS g WHERE g."appointmentId" = a.id;
ALTER TABLE "Appointment" ADD CONSTRAINT appuntamenti_accesso_completo CHECK (
    (impronta_browser IS NULL AND impronta_token IS NULL AND scadenza_accesso IS NULL)
    OR (impronta_browser IS NOT NULL AND impronta_token IS NOT NULL AND scadenza_accesso IS NOT NULL)
);
CREATE UNIQUE INDEX appuntamenti_impronta_token_key ON "Appointment"(impronta_token);
CREATE INDEX appuntamenti_impronta_browser_scadenza_accesso_idx ON "Appointment"(impronta_browser, scadenza_accesso);

DROP TABLE "GuestAccess", "Contact", "PhoneIdentity", "WeeklySlot", "WeeklyPause", "Absence";

ALTER TABLE "Barber" RENAME TO barbieri;
ALTER TABLE barbieri RENAME COLUMN "fullName" TO nome_completo;
ALTER TABLE barbieri RENAME COLUMN "address" TO indirizzo;
ALTER TABLE barbieri RENAME COLUMN "dayOff" TO giorno_libero;
ALTER TABLE barbieri RENAME COLUMN "priceHair" TO prezzo_capelli;
ALTER TABLE barbieri RENAME COLUMN "priceBeard" TO prezzo_barba;
ALTER TABLE barbieri RENAME COLUMN "priceCombo" TO prezzo_capelli_e_barba;
ALTER TABLE barbieri RENAME COLUMN "priceShampoo" TO prezzo_shampoo;
ALTER TABLE barbieri RENAME COLUMN "schedule" TO orari;
ALTER TABLE barbieri RENAME CONSTRAINT "Barber_pkey" TO barbieri_pkey;
ALTER TABLE barbieri RENAME CONSTRAINT "Barber_nickname_key" TO barbieri_nickname_key;

ALTER TABLE "Appointment" RENAME TO appuntamenti;
ALTER TABLE appuntamenti RENAME COLUMN "barberId" TO id_barbiere;
ALTER TABLE appuntamenti RENAME COLUMN "firstName" TO nome;
ALTER TABLE appuntamenti RENAME COLUMN "lastName" TO cognome;
ALTER TABLE appuntamenti RENAME COLUMN "phone" TO telefono;
ALTER TABLE appuntamenti RENAME COLUMN "start" TO inizio;
ALTER TABLE appuntamenti RENAME COLUMN "end" TO fine;
ALTER TABLE appuntamenti RENAME COLUMN "status" TO stato;
ALTER TABLE appuntamenti RENAME COLUMN "service" TO servizio;
ALTER TABLE appuntamenti RENAME COLUMN "price" TO prezzo;
ALTER TABLE appuntamenti RENAME COLUMN "origin" TO origine;
ALTER TABLE appuntamenti RENAME COLUMN "createdAt" TO creato_il;
ALTER TABLE appuntamenti RENAME CONSTRAINT "Appointment_pkey" TO appuntamenti_pkey;
ALTER TABLE appuntamenti RENAME CONSTRAINT "Appointment_barberId_fkey" TO appuntamenti_id_barbiere_fkey;
ALTER TABLE appuntamenti RENAME CONSTRAINT "Appointment_no_overlap" TO appuntamenti_senza_sovrapposizione;
ALTER INDEX "Appointment_barberId_start_idx" RENAME TO appuntamenti_id_barbiere_inizio_idx;
ALTER INDEX "Appointment_phone_status_end_idx" RENAME TO appuntamenti_telefono_stato_fine_idx;

ALTER TABLE "StaffAccount" RENAME TO utenti;
ALTER TABLE utenti RENAME COLUMN "codeHash" TO impronta_codice;
ALTER TABLE utenti RENAME COLUMN "role" TO ruolo;
ALTER TABLE utenti RENAME COLUMN "barberId" TO id_barbiere;
ALTER TABLE utenti RENAME CONSTRAINT "StaffAccount_pkey" TO utenti_pkey;
ALTER TABLE utenti RENAME CONSTRAINT "StaffAccount_nickname_key" TO utenti_nickname_key;
ALTER TABLE utenti RENAME CONSTRAINT "StaffAccount_barberId_key" TO utenti_id_barbiere_key;
ALTER TABLE utenti RENAME CONSTRAINT "StaffAccount_barberId_fkey" TO utenti_id_barbiere_fkey;
-- Un solo amministratore, anche in caso di richieste concorrenti.
CREATE UNIQUE INDEX utenti_amministratore_unico ON utenti (ruolo) WHERE ruolo = 'ADMIN';

ALTER TABLE "StaffSession" RENAME TO sessioni;
ALTER TABLE sessioni RENAME COLUMN "tokenHash" TO impronta_token;
ALTER TABLE sessioni RENAME COLUMN "accountId" TO id_utente;
ALTER TABLE sessioni RENAME COLUMN "expiresAt" TO scadenza;
ALTER TABLE sessioni RENAME CONSTRAINT "StaffSession_pkey" TO sessioni_pkey;
ALTER TABLE sessioni RENAME CONSTRAINT "StaffSession_accountId_fkey" TO sessioni_id_utente_fkey;
ALTER INDEX "StaffSession_accountId_idx" RENAME TO sessioni_id_utente_idx;
ALTER INDEX "StaffSession_expiresAt_idx" RENAME TO sessioni_scadenza_idx;

DROP TABLE "RateLimit";
COMMIT;
