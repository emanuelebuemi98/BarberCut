# BarberCut

**Prenotazioni online e agende per barbieri.** BarberCut è la piattaforma, non un salone. Ogni barbiere ha il proprio profilo pubblico, la propria agenda, il proprio listino e la propria rubrica clienti.

## Stato del progetto

Il repository contiene il codice del primo MVP, con Next.js, TypeScript, Tailwind CSS, Prisma e PostgreSQL. Per provarlo localmente servono Node.js 24, npm e Docker Desktop. Il database locale è distinto da GymPulse; Neon e Vercel vanno configurati separatamente.

## Prima versione

- **Prenota, senza account:** il cliente sceglie barbiere, servizio e orario libero da oggi a 15 giorni dopo, inclusi. Inserisce solo nome e cognome e può prendere più appuntamenti. Non riceve email né SMS.
- **Le mie prenotazioni:** il cliente ritrova gli appuntamenti attivi nel browser usato per prenotare. Può spostarli o eliminarli singolarmente dallo stesso browser. L’eliminazione è definitiva e libera lo slot se è ancora prenotabile.
- **Agenda e Rubrica:** da Agenda il barbiere inserisce una prenotazione manuale nel calendario. Da Rubrica consulta e gestisce gli appuntamenti del giorno con nominativi e servizi, senza schede contatto.
- **Area barbieri:** chi ha il codice d’invito comune può registrarsi e scegliere un codice segreto individuale. Il login è unico per admin e barbieri e richiede nickname e codice di accesso, non l’invito. Ogni barbiere gestisce solo la propria agenda, rubrica, disponibilità e listino. Indirizzo facoltativo.
- **Amministrazione:** area riservata per consultare profili, agende e rubriche, sostituire il codice segreto di un barbiere o eliminarne profilo, account e appuntamenti dopo conferma. I barbieri si iscrivono solo con l’invito.
- **Tema:** sole e luna nella barra in alto per scegliere il tema chiaro o scuro; il browser ricorda la scelta.

L’interfaccia è pensata per telefono e desktop. Pagamenti online e invii automatici non sono inclusi.

## Documentazione

- [Specifiche dell’MVP](docs/mvp.md): pagine, flussi, perimetro e criteri di accettazione.
- [Architettura](docs/architettura.md): stack, struttura e regole per l’agenda.
- [Avvio locale e deploy](docs/deploy.md): Docker, configurazione dell’invito, primo amministratore e istruzioni Neon/Vercel.

Per provare il flusso completo, avvia l’app in locale, configura l’invito e registrati dalla pagina [Area barbieri](http://127.0.0.1:3001/login).
