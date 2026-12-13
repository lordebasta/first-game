# The Zone Likes It Quiet

Mock interattivo con simulazione in Rust e interfaccia HTML, CSS e JavaScript.
Dalla root del repository, avvia il server locale e apri
[la vedetta nel browser](http://127.0.0.1:4176/).

```sh
bash the-zone-likes-it-quiet/mock/run.sh
```

Serve `rustc` nel PATH. Puoi passare una porta diversa come ultimo argomento.

- **Luce** confronta tre varianti della vedetta sulla stessa schermata.
- **Anteprima** passa dall'apertura a un avamposto con giardino, abitanti e danni riparabili. Cambiare scenario carica un nuovo stato dimostrativo.
- **Audio** attiva un brano ambient originale sintetizzato nel browser e il suono del rientro.
- La colonna sinistra raccoglie salute, cibo e materiali. Passa il puntatore su una risorsa o raggiungila con Tab per leggere come varia.
- Il giardino si può costruire più volte. Ogni giardino aggiunge una porzione ogni 12 secondi. Il costo in materiali parte da 7 e cresce di 3 per costruzione.
- Nell'apertura, due ricerche bastano a costruire la camera privata. Nell'anteprima avanzata puoi vedere gli slot dell'equipaggiamento e assumere la guida per provare le priorità degli abitanti.

I tempi del mock sono accelerati. La partita dimostrativa resta in memoria nel processo locale. Le emissioni sono previste più avanti nella progressione.
