# Pravila pisanja (`sr`)

Ova pravila važe za svaki tekst koji agent piše u folderu podataka kada je jezik beleški `sr`: beleške, teme, predloge i tikete. Pravila su srpski ekvivalent standarda ASD-STE100 (Simplified Technical English). Piši na srpskom, latinicom, sa punom dijakritikom: č, ć, š, đ, ž.

## Reči

- Koristi najjednostavniju uobičajenu reč, sa samo jednim značenjem: _koristi_, ne _upotrebljava se_. _Da bi_, ne _u cilju_.
- Tehnički nazivi ostaju kako jesu: identifikatori iz koda, putanje, endpointi, nazivi proizvoda i oznake tiketa. Identifikatore iz koda stavi u backtickove.
- Uobičajeni tehnički glagoli su dozvoljeni u srpskom obliku: _merge-uje_, _deploy-uje_, _commit-uje_, _migrira_, _renderuje_.
- Koristi jedan termin za jedan pojam u celom tekstu. Ako jednom napišeš _zahtev za odsustvo_, ne piši kasnije _molba_.
- Ako engleski termin nema uobičajenu srpsku reč, zadrži engleski termin. Objasni ga u nekoliko reči pri prvoj upotrebi.

## Glagoli

- Koristi aktiv: _Ova izmena dodaje proveru_, ne _Provera je dodata_.
- Za radnju koristi glagol, ne imenicu: _proverava ulaz_, ne _vrši proveru ulaza_.
- Koristi sadašnje vreme za ono što sistem radi sada. Koristi prošlo vreme za ono što se desilo.

## Rečenice

- Jedna tema u jednoj rečenici.
- Uputstvo ima najviše 20 reči. Opis ima najviše 25 reči.
- Uputstvo piši u imperativu: _Pokreni `pnpm db:migrate` pre deploy-a._
- Uslov stavi pre uputstva: _Ako migracija padne, vrati backup._
- Za niz koraka ili stavki koristi vertikalnu listu.
- Između dve tvrdnje stavi tačku. Ne koristi tačku-zarez. Dve tačke samo uvode listu.

## Pasusi

- Najvažnija informacija ide prva.
- Jedna tema u jednom pasusu, sa najviše šest rečenica.

## Primer

Pre:

> Ovaj predlog u suštini vrši refaktorisanje toka odobravanja u cilju korišćenja novog servisa, koji je uveden kako bi se konflikti detektovali pre samog upisa.

Posle:

> Predlog premešta proveru konflikta u novi servis. Servis nalazi konflikte pre upisa. Odobravanje i kreiranje koriste istu proveru.
