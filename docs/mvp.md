# Specifiche dell’MVP

## Obiettivo del pilota

BarberCut è una piattaforma per più barbieri. Non si crea né si amministra un «salone». Ogni barbiere ha un profilo pubblico con il proprio nominativo e, se lo inserisce, via e numero civico. Agenda e rubrica restano private.

## Pagine e accessi

| Pagina | Chi la usa | Cosa può fare |
| --- | --- | --- |
| Prenota (`/`) | Chiunque, senza account | Sceglie barbiere, servizio e slot libero; inserisce nome, cognome e telefono. |
| Gestisci prenotazione | Cliente riconosciuto sul browser usato per prenotare, oppure chi ha conservato il link privato | Consulta, sposta o annulla il proprio appuntamento. Nessuna email o SMS. |
| Registrati come barbiere (`/registrati`) | Chi ha ricevuto l’invito | Inserisce nome completo e nickname e sceglie un codice segreto individuale. |
| Accedi (`/login`) | Amministratore e barbieri registrati | Accede con nickname e codice. L’app riconosce il ruolo: Amministrazione per l’admin, Agenda personale per il barbiere. |
| Amministrazione (`/amministrazione`) | Solo l’amministratore autenticato | Consulta profili, agende e rubriche; ripristina l’accesso o elimina definitivamente un barbiere con tutti i suoi dati collegati, confermando il nickname. |

`BARBER_INVITE_CODE` è un invito condiviso, verificato solo alla registrazione. Il login usa il codice segreto individuale, che deve essere diverso dall’invito.

## Flusso cliente

1. Sceglie un barbiere. Vede il nominativo, l’eventuale indirizzo e il listino. Seleziona **Taglio capelli**, **Taglio barba** o **Capelli e barba** tra i servizi offerti e può aggiungere **Shampoo** se disponibile. Vede il prezzo totale prima di confermare e paga di persona.
2. Sceglie uno slot libero, inserisce nome, cognome e numero di telefono. Il server verifica che lo slot sia ancora disponibile e che il numero non abbia un appuntamento attivo. Se i controlli passano, la conferma è immediata: non serve l’approvazione del barbiere.
3. Vede la conferma con il pulsante **Gestisci prenotazione**. Lo stesso browser ritrova l’appuntamento alla visita successiva. Il cliente può anche copiare e salvare il link privato mostrato a schermo per aprirlo da un altro dispositivo o dopo aver cancellato i cookie. Non viene inviato alcun messaggio.
4. Può **spostare** l’appuntamento su un altro slot libero dello stesso barbiere oppure **annullarlo**. Se lo spostamento fallisce, conserva lo slot precedente. L’annullamento libera subito lo slot se è ancora prenotabile; l’appuntamento scompare da «La mia prenotazione», mentre il gestionale conserva lo stato «Annullato».

### Finestra di prenotazione online

Si può scegliere da **oggi a oggi + 15 giorni di calendario**, estremi inclusi, nel fuso `Europe/Rome`. Il 2 dicembre, per esempio, si può scegliere dal 2 al 17 dicembre compreso. Gli orari già passati non si possono scegliere. Lo stesso limite vale per gli spostamenti online.

### Una prenotazione attiva per numero

Lo stesso numero di telefono può avere **una sola prenotazione attiva** in tutta BarberCut, anche se il cliente cambia giorno, barbiere, dispositivo o browser. Un appuntamento confermato conta fino alla fine prevista o all’annullamento. Poi il cliente può prenotare di nuovo, con lo stesso barbiere o con un altro.

Il numero viene usato per il blocco, non come credenziale. Due persone che condividono un numero non possono avere appuntamenti attivi contemporaneamente. Il telefono non è verificato: usare un altro numero aggira il controllo. Chi perde sia il link privato sia l’accesso al browser di prenotazione deve rivolgersi al barbiere; conoscere nome e telefono non basta per aprire o annullare una prenotazione.

## Agenda, listino e rubrica del barbiere

- Ogni barbiere imposta gli **slot prenotabili** della propria settimana, ad esempio 09:00–10:00 e 10:00–11:00. Ogni prenotazione occupa uno slot intero. Può lasciare una fascia non prenotabile per la pausa pranzo, ad esempio 13:00–14:00, e scegliere il proprio **giorno libero settimanale**.
- Imposta giorno, inizio, fine e durata delle fasce di lavoro; BarberCut ricava gli slot interi. Le pause settimanali si impostano per giorno, inizio e fine. Le modifiche a orari, pause e giorno libero non si salvano se entrano in conflitto con appuntamenti confermati ancora attivi.
- Le ferie sono facoltative e comprendono entrambe le date indicate. Nel calendario pubblico i giorni di ferie sono barrati e non prenotabili. Se il periodo include appuntamenti confermati non ancora iniziati, il barbiere vede il conteggio e deve confermare l’annullamento prima di salvare. Gli appuntamenti restano nello storico come annullati, non più nella gestione cliente. Non vengono inviate notifiche.
- Decide quali servizi offrire e con quali prezzi: **capelli**, **barba**, **capelli e barba** e **shampoo** come aggiunta facoltativa. I prezzi già concordati non cambiano quando si aggiorna il listino.
- Vede i clienti che hanno appuntamenti con lui, non quelli degli altri. Può registrare anche gli appuntamenti presi a voce, con nome, cognome e telefono, e gestire gli appuntamenti della propria agenda.
- Se un cliente torna con un altro barbiere, gli appuntamenti precedenti restano solo nella rubrica del barbiere originario. Il pubblico non vede rubriche o nominativi dei clienti.

## Criteri di accettazione

- Due richieste contemporanee per lo stesso slot non possono entrambe riuscire. Lo stesso vale per due prenotazioni contemporanee con lo stesso numero, anche per barbieri o giorni diversi. Lo stesso numero scritto con spazi o con il prefisso italiano dove sottinteso conta una sola volta.
- Un cliente ritrova l’appuntamento sul browser usato per prenotare. Su un altro dispositivo può aprirlo con il link salvato, ma digitare nome e telefono non gli dà accesso all’appuntamento.
- Annullando una prenotazione si libera subito lo slot per un altro cliente, se è ancora futuro e prenotabile, e il numero del cliente può essere usato per una nuova prenotazione. Aprire il link da solo non annulla nulla.
- Il 2 dicembre si può scegliere fino al 17 incluso; dal 3 dicembre il 18 entra nella finestra. Una pausa o un giorno libero non compaiono tra le disponibilità del barbiere.
- Il riepilogo mostra il prezzo del servizio e l’eventuale aggiunta dello shampoo. Modificare il listino non cambia il prezzo di una prenotazione già confermata.
- Solo chi conosce l’invito può registrarsi come barbiere. L’invito non consente il login. Ogni barbiere può aprire solo la propria agenda e rubrica, anche cambiando l’indirizzo o i parametri della richiesta.

## Da definire prima del lancio

- Eventuali termini minimi per prenotare, spostare o annullare in giornata. In ogni caso non si può intervenire su un appuntamento già iniziato dal link cliente.
- Informativa e tempi di conservazione di telefono e storico. Non si usano i numeri per invii automatici o promozioni in questa versione.
