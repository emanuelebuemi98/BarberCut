BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE barbieri, utenti IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT FROM barbieri AS b
        LEFT JOIN utenti AS u ON u.id_barbiere = b.id AND u.ruolo = 'BARBER'
        WHERE u.id IS NULL OR u.nickname IS DISTINCT FROM b.nickname OR b.nome_completo !~ '[^[:space:]]'
    ) THEN
        RAISE EXCEPTION 'Migrazione interrotta: esistono profili di barbieri senza account, con nickname discordante o con nome vuoto.';
    END IF;
END $$;

ALTER TABLE utenti ADD COLUMN nome_completo TEXT;
UPDATE utenti AS u
SET nome_completo = b.nome_completo
FROM barbieri AS b
WHERE u.ruolo = 'BARBER' AND u.id_barbiere = b.id;

ALTER TABLE utenti ADD CONSTRAINT utenti_nome_obbligatorio_per_barbieri CHECK (
    ruolo <> 'BARBER' OR (nome_completo IS NOT NULL AND nome_completo ~ '[^[:space:]]')
);

ALTER TABLE barbieri DROP COLUMN nome_completo, DROP COLUMN nickname;
ALTER TABLE barbieri RENAME TO indicazioni_barbieri;
ALTER TABLE indicazioni_barbieri RENAME CONSTRAINT barbieri_pkey TO indicazioni_barbieri_pkey;
COMMIT;
