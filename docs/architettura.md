# Architettura iniziale

## Stack proposto

BarberCut usa **Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL 18 e Prisma**, senza condividere database, utenti o credenziali con GymPulse. Le sessioni del personale usano token casuali in cookie `HttpOnly`, con hash e scadenza su PostgreSQL. Il codice personale è verificato con `scrypt`; la sostituzione revoca le sessioni esistenti del barbiere.

## Struttura

Il progetto è un’app Next.js con Server Components per la lettura e Server Actions per le scritture. L’accesso al database è lato server e si inizializza alla prima richiesta, non durante l’importazione dei moduli.

| Percorso | Responsabilità |
| --- | --- |
| `src/app/` | Percorsi e metadata di Next.js. Ogni `page.tsx` delega a una schermata o, per un vecchio indirizzo, esegue un redirect. |
| `src/features/pubblico/` | Componenti, Server Actions e utility per profili pubblici, scelta dello slot e gestione della prenotazione. |
| `src/features/privato/` | Componenti, Server Actions e utility per accesso, iscrizione, agenda, rubrica, listino e Amministrazione. |
| `src/components/` | Shell condivisa, intestazione, piè di pagina, marchio e selettore del tema. |
| `src/server/` | Autorizzazione, disponibilità, scrittura degli appuntamenti e sessioni cliente. |
| `prisma/` | Schema e migrazioni PostgreSQL. |

## Modello dati

Quattro tabelle applicative: `utenti` per nome completo, nickname, ruolo e credenziali, `indicazioni_barbieri` per indirizzo, listino e orari, `appuntamenti` per prenotazioni, recapiti e accesso cliente e `sessioni` per gli accessi del personale. Prisma espone nomi TypeScript indipendenti e conserva il proprio registro delle migrazioni. La rubrica si ricava dagli appuntamenti del singolo barbiere, non da un’anagrafica separata.

BarberCut non ha un’entità «salone». Per il pilota il fuso orario è `Europe/Rome`.

- **Account interno:** ruolo `ADMIN` o `BARBER`. La registrazione controlla `BARBER_INVITE_CODE` sul server, poi crea atomicamente un profilo e un account `BARBER`. Il login unico usa nickname e codice di accesso; il ruolo salvato stabilisce la destinazione dopo la verifica dell’hash. L’amministratore può sostituire il codice di un barbiere; il database ammette un solo amministratore. L’invito non dà accesso agli account esistenti né all’Amministrazione. Non è attivo un limite applicativo ai tentativi: prima di pubblicare, proteggere l’accesso anche a livello di piattaforma.
- **Profilo barbiere:** nominativo pubblico e indirizzo facoltativo (via e civico). I dati di accesso non sono esposti dal profilo.
- **Listino:** servizi e prezzi per barbiere, con shampoo come aggiunta opzionale. PostgreSQL conserva gli importi in euro con due decimali (`NUMERIC(12,2)`); l’app somma e confronta i prezzi con `Decimal`. L’appuntamento conserva il servizio, gli extra e il prezzo totale concordato, indipendentemente dalle modifiche al listino.
- **Slot e indisponibilità:** intervalli settimanali scelti dal barbiere, con giorno libero, pause e assenze. Uno slot intero è occupato da una sola prenotazione; gli intervalli possono essere adiacenti ma non sovrapposti.
- **Identità di prenotazione:** riferimento interno univoco al numero normalizzato in formato internazionale (ad esempio con il prefisso `+39` per i numeri italiani). Serve per il limite di una prenotazione, non autorizza l’accesso e non è un account cliente.
- **Cliente in rubrica:** scheda legata a un solo barbiere, con nome, cognome e telefono. Lo storico di un barbiere non si unisce a quello di un altro quando il numero coincide.
- **Appuntamento:** barbiere, cliente della rubrica corrispondente, slot, servizio, extra, prezzo, stato e origine. Annullarlo libera l’occupazione e conserva lo storico.

## Regole da applicare sul server

1. **Nessuno slot doppio.** Ricontrollare slot, servizio, pause e assenze prima di confermare. Il database deve impedire occupazioni concorrenti dello stesso slot e sovrapposizioni in agenda; le modifiche di disponibilità non devono invalidare silenziosamente prenotazioni già confermate.
2. **Una prenotazione attiva per numero.** Prenotazioni online e manuali passano dallo stesso controllo. Serializzare per identità di prenotazione le modifiche che incidono sul limite, verificando stato e fine dell’appuntamento nella stessa transazione che salva la modifica. Due richieste concorrenti con la stessa identità non devono riuscire entrambe.
3. **Browser e link separati dal telefono.** Il browser ritrova la prenotazione tramite un cookie di sessione dedicato, non tramite fingerprinting. Il link mostrato a schermo usa un token casuale con scadenza, limitato al singolo appuntamento; il server conserva solo la rappresentazione necessaria a verificarlo. Né il nome né il telefono costituiscono una prova d’identità. Il rifiuto di una prenotazione per numero già impegnato non divulga il barbiere, l’orario o i dati della prenotazione esistente. Limitare le richieste al modulo pubblico per ridurre abusi; senza verifica del numero restano possibili errori o prenotazioni inserite con il numero altrui.
4. **Annullamento e spostamento atomici.** Le modifiche richiedono un’azione esplicita autorizzata. L’annullamento aggiorna lo stato e libera contestualmente lo slot. Lo spostamento conferma il nuovo slot prima di perdere quello vecchio: se la transazione fallisce, non cambia nulla.
5. **Fuso orario esplicito.** Orari e giorno libero si interpretano nel fuso di BarberCut. Gli appuntamenti si salvano come istanti. Il limite online è da oggi a oggi più 15 giorni di calendario inclusi, non 360 ore, sia nella ricerca sia al salvataggio.
6. **Permessi per barbiere.** Il server verifica ruolo e proprietà delle risorse a ogni richiesta. Solo l’amministratore ha una vista generale. Nessun nominativo cliente, telefono o dettaglio privato compare negli orari pubblici o nei log applicativi; anche codici e token sono esclusi dai log.

Database di sviluppo e produzione restano separati. Nel repository entrano solo esempi fittizi, mai numeri reali, credenziali o copie del database. L’MVP non integra provider email o SMS.
