# Specifiche dell’MVP

## Obiettivo del pilota

BarberCut è una piattaforma per più barbieri. Non si crea né si amministra un «salone». Ogni barbiere ha un profilo pubblico con il proprio nominativo e, se lo inserisce, via e numero civico. Agenda e rubrica restano private.

## Pagine e accessi

| Pagina | Chi la usa | Cosa può fare |
| --- | --- | --- |
| Prenota (`/`) | Chiunque, senza account | Sceglie barbiere, servizio e slot libero; inserisce nome e cognome. |
| Le mie prenotazioni (`/gestisci`) | Chi usa il browser da cui sono state fatte le prenotazioni | Vede gli appuntamenti attivi di quel browser e può spostarli o eliminarli singolarmente. |
| Registrati come barbiere (`/registrati`) | Chi ha ricevuto l’invito | Inserisce nome completo e nickname e sceglie una password individuale. |
| Accedi (`/login`) | Amministratore e barbieri registrati | Accede con nickname e password. L’app apre Amministrazione o Agenda in base al ruolo. |
| Agenda (`/agenda`) | Il barbiere autenticato | Inserisce direttamente gli appuntamenti presi a voce o tramite messaggio. |
| Rubrica (`/rubrica`) | Il barbiere autenticato | Consulta e gestisce gli appuntamenti del giorno scelto. |
| Amministrazione (`/amministrazione`) | Solo l’amministratore autenticato | Consulta profili e calendari, ripristina l’accesso o elimina definitivamente un barbiere con tutti i dati collegati, confermando il nickname. |

`BARBER_INVITE_CODE` è un invito condiviso, verificato solo alla registrazione. La password individuale deve essere diversa dall’invito.

## Flusso cliente

1. Sceglie un barbiere. Vede il nominativo, l’eventuale indirizzo e il listino. Seleziona **Taglio capelli**, **Taglio barba** o **Capelli e barba** tra i servizi offerti e può aggiungere **Shampoo**. Vede il totale prima di confermare e paga di persona.
2. Sceglie uno slot libero e inserisce nome e cognome. Il server verifica la disponibilità; non serve l’approvazione del barbiere. Si possono prendere più appuntamenti nella finestra disponibile. Gli omonimi non si bloccano a vicenda.
3. Lo stesso browser ritrova le prenotazioni attive. Non vengono inviati email o SMS.
4. Può **spostare** un appuntamento su un altro slot libero dello stesso barbiere o **eliminarlo** prima dell’inizio. Se lo spostamento fallisce, conserva lo slot precedente. L’eliminazione è definitiva: non rimane una voce nello storico e lo slot torna libero se è ancora prenotabile. Gli altri appuntamenti restano intatti.

### Finestra di prenotazione online

Si può scegliere da **oggi a oggi + 15 giorni di calendario**, estremi inclusi, nel fuso `Europe/Rome`. Il 2 dicembre, per esempio, si può scegliere dal 2 al 17 dicembre compreso. Gli orari già passati non si possono scegliere. Lo stesso limite vale per gli spostamenti online. La prenotazione manuale del barbiere può andare oltre questo limite.

### Accesso alla prenotazione

Nome e cognome servono al barbiere, non sono credenziali. L’accesso alla lista richiede il cookie del browser che ha prenotato. Non viene generato un link privato. Da un altro browser o dopo aver cancellato i cookie, il cliente deve rivolgersi al barbiere. Le prenotazioni manuali non compaiono nella lista cliente.

## Agenda, disponibilità, listino e rubrica

- Da **Agenda** il barbiere sceglie un giorno e uno slot libero, poi inserisce nome, cognome e servizio. Gli slot occupati non sono selezionabili e mostrano nominativo, servizio ed eventuale shampoo. Non vengono inviate notifiche o messaggi WhatsApp.
- In **Rubrica** sceglie una data e vede gli appuntamenti e i relativi servizi in ordine di orario. Ogni appuntamento ha una voce propria anche in caso di omonimia. I completati e le mancate presentazioni restano consultabili. Dal dettaglio può gestire un appuntamento esistente.
- In **Disponibilità** sceglie giorni di lavoro, apertura, chiusura, durata e pausa pranzo. Gli slot ripartono dalla fine della pausa, senza attraversarla. L’ultimo slot può essere più breve per arrivare alla chiusura. Le modifiche a orari, pause e giorni lavorativi non si salvano se entrano in conflitto con appuntamenti confermati ancora attivi.
- Le ferie sono facoltative e includono entrambe le date indicate. Nel calendario pubblico quei giorni sono barrati e non prenotabili. Se ci sono appuntamenti confermati non ancora iniziati, il barbiere vede il conteggio e deve confermarne l’eliminazione definitiva prima di salvare. Non vengono inviate notifiche.
- Il barbiere imposta i prezzi di **capelli**, **barba**, **capelli e barba** e **shampoo** come aggiunta facoltativa. I prezzi concordati non cambiano aggiornando il listino.

## Criteri di accettazione

- Due richieste contemporanee per lo stesso slot non possono entrambe riuscire. Si possono invece prenotare più slot distinti anche con lo stesso nominativo.
- Nel calendario pubblico gli slot occupati non mostrano i nomi o i servizi degli altri clienti.
- Dopo l’eliminazione, l’appuntamento sparisce da Agenda, Rubrica e gestione cliente; gli altri appuntamenti restano disponibili per la gestione.
- Un riposo, una pausa o un giorno di ferie non offrono slot prenotabili.
- Solo chi conosce l’invito può registrarsi come barbiere. L’invito non consente il login. Ogni barbiere può aprire solo il proprio calendario, anche cambiando l’indirizzo o i parametri della richiesta.

## Da definire prima del lancio

- Eventuali termini minimi per prenotare, spostare o eliminare in giornata.
- Informativa e tempi di conservazione dei nominativi e dello storico degli appuntamenti.
