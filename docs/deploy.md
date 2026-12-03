# Da PostgreSQL locale a Neon e Vercel

## In locale (Prompt dei comandi di Windows)

Con Node.js 24 e Docker Desktop avviato, crea il file `.env` nella radice di BarberCut con queste due variabili:

```dotenv
DATABASE_URL="postgresql://barbercut:barbercut@127.0.0.1:5433/barbercut"
BARBER_INVITE_CODE="sostituisci-con-un-invito-casuale"
```

Non committare il file. In locale non servono `AUTH_SECRET` né `DIRECT_DATABASE_URL`: Prisma usa `DATABASE_URL` anche per le migrazioni. Se avevi già impostato `DIRECT_DATABASE_URL` nel file o nel terminale, rimuovila oppure verifica che punti al database locale prima di migrare. La connessione d’esempio vale solo per il Compose locale, separato da GymPulse.

Dalla radice di BarberCut, in CMD:

```bat
docker compose up -d
npm ci
npm run db:deploy
npm run db:admin -- emanuele --codice-personale
npm run dev -- --hostname 127.0.0.1
```

`npm ci` esegue già `postinstall`. Se le dipendenze sono già installate e hai appena aggiornato lo schema, basta `npm run postinstall` per rigenerare il client. Ferma l’app prima di applicare la migrazione che converte lo schema alle quattro tabelle applicative.

### Invito e accessi

Nel file `.env` della radice di BarberCut aggiungi la variabile `BARBER_INVITE_CODE` con un segreto casuale di almeno 12 caratteri. Non usare il codice segreto dell’admin e non committare il file. Riavvia `npm run dev` dopo aver salvato. Se la variabile manca o non è valida, l’iscrizione resta chiusa.

- [App](http://127.0.0.1:3001) · [Accedi](http://127.0.0.1:3001/login) · [Registrazione barbieri](http://127.0.0.1:3001/registrati)
- Admin e barbieri usano lo stesso accesso, con nickname e codice di accesso. Il ruolo salvato decide la destinazione: Amministrazione o Agenda. Crea l’admin da CMD solo se non ne esiste già uno; `--codice-personale` lo chiede con input nascosto. Un secondo admin viene rifiutato.

Lo stesso invito serve per tutte le iscrizioni. Ogni barbiere sceglie un codice segreto distinto dall’invito per il login; aggiornare l’invito non cambia gli account esistenti. Dopo l’iscrizione, imposta un prezzo e almeno uno slot futuro dal gestionale per rendere il profilo prenotabile.

Il file `docker-compose.yaml` avvia il container `barbercut-db` e usa il volume Compose `barbercut-db`. Se il vecchio container occupa ancora la porta `5433`, fermalo prima di avviare il nuovo. Per fermare PostgreSQL senza eliminare i dati usa `docker compose stop`.

## Produzione

1. Crea un database PostgreSQL **dedicato a BarberCut** su Neon. Usa PostgreSQL 18 e scegli una regione vicina alle funzioni Vercel.
2. Configura `DATABASE_URL` su Vercel con la URL **pooled** di Neon e le impostazioni TLS fornite da Neon. `DIRECT_DATABASE_URL`, con la URL **diretta**, serve alla CLI delle migrazioni: custodiscila nel tuo ambiente di deploy, non nelle variabili pubbliche né nei file versionati. Evita di assegnare il database di produzione alle preview.
3. Da una shell di deployment impostata sul progetto Neon corretto, esegui `npm ci` e `npm run db:deploy` prima del deploy che usa lo schema. Per un database già popolato, controlla target e backup prima di migrare. La migrazione iniziale usa l’estensione PostgreSQL `btree_gist` per impedire le sovrapposizioni; l’utente di migrazione deve poterla abilitare.
4. Per il primo amministratore, usa `npm run db:admin -- <nickname>` con `DATABASE_URL` impostata sul database di produzione. Il comando mostra un codice generato, senza credenziali predefinite. Per aprire le iscrizioni ai barbieri, configura `BARBER_INVITE_CODE` anche su Vercel come variabile riservata lato server.
5. Importa il repository in Vercel con preset **Next.js**, Node.js **24.x** e root nella cartella contenente `package.json`. La build esegue `next build`, non applica migrazioni o seed e non legge il database per prerenderizzare le pagine dinamiche. Prima di aprire il sito ai clienti, verifica sul dominio HTTPS la creazione di un barbiere e il ciclo di prenotazione, spostamento e annullamento con dati di prova.

Non pubblicare dati reali prima di aver predisposto informativa, conservazione e gestione delle richieste di cancellazione. Il telefono non viene verificato: non è una credenziale e non garantisce l’identità della persona.

## Verifiche locali

```bat
npm run lint
npm run typecheck
npm run build
```

### Prova nel browser

1. Registra un barbiere fittizio con l’invito. Accedi con il codice segreto individuale, imposta listino e slot; verifica agenda e rubrica. L’invito non deve funzionare come codice di login.
2. Prenota uno slot e torna a **La mia prenotazione**. Apri il link privato in incognito e verifica che mostri lo stesso appuntamento, senza modificarlo. Annulla e verifica che l’appuntamento scompaia dalla vista cliente e lo slot torni libero.
3. Accedi come amministratore in un altro contesto e verifica che possa consultare il barbiere. Ripeti su viewport da telefono, ad esempio dalla modalità mobile di DevTools (320–390 px). `127.0.0.1` è raggiungibile solo dal PC: questo avvio non espone l’app alla rete locale.
