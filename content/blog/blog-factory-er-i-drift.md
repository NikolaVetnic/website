---
title: Blog Factory er i drift
date: 2026-12-05
summary: Nå kan jeg publisere et blogginnlegg ved å skrive det i en sak på GitHub. Dette innlegget er det første som er laget på den måten.
tags: [site, code]
---

![image](image.webp)

Dette innlegget er ikke skrevet i en editor, og ingen har lagt en fil i repoet for hånd. Jeg skrev det i et skjema på GitHub, satte på en etikett, og resten tok en liten «fabrikk» seg av. Det er det første innlegget som er laget på denne måten.

## 1 Hvorfor

Nettstedet er en statisk side: hvert innlegg er en Markdown-fil som bygges til ferdig HTML før det legges ut. Det er raskt og enkelt, men det betyr også at jeg må sitte ved datamaskinen min for å skrive et innlegg, med repoet, en editor og Git.

Jeg ville kunne skrive et innlegg hvor som helst, også fra mobilen, uten å tenke på filer og grener.

## 2 Hvordan det virker

```mermaid
flowchart LR
  A[Sak på GitHub] --> B[Workflow]
  B --> C[Innlegg og bilder]
  C --> D[Pull request]
  D --> E[Jeg fletter]
  E --> F[Nettstedet]
```

1. Jeg oppretter en sak med skjemaet _Blog post_: tittel, et kort sammendrag, noen tagger og selve teksten.
2. Skjemaet setter etiketten `blog:final`, og det starter en workflow i GitHub Actions.
3. Et lite skript leser saken og lager innlegget. Adressen lages av tittelen, så «Blog Factory er i drift» blir `blog-factory-er-i-drift`.
4. Bilder jeg drar inn i saken, lastes ned og gjøres om til WebP, så de hører til innlegget i stedet for å ligge hos GitHub.
5. Siden bygges med det nye innlegget. Er noe galt, for eksempel et tomt sammendrag eller et bilde som ikke kan leses, får saken en kommentar som forklarer hva.
6. Går alt bra, åpnes en pull request. Den leser jeg gjennom og fletter, og da er innlegget ute.

Vil jeg endre noe, redigerer jeg saken, så oppdateres pull requesten av seg selv.

## 3 Hvem som kan bruke den

Repoet er offentlig, så hvem som helst kan opprette en sak. Fabrikken gjør likevel bare noe for saker jeg selv har opprettet. Andres bloggsaker lukkes med en vennlig kommentar.

Den har også en bryter: én innstilling i repoet slår hele fabrikken av eller på, uten at jeg må endre noe i koden.

## 4 Hva som kommer

Neste steg er at jeg bare skriver noen stikkord, og en AI-agent skriver innlegget ut fra dem, i min stil og på det språket stikkordene er skrevet på. Det blir fortsatt en pull request som jeg leser og fletter selv, så det siste ordet er alltid mitt.

Mer om det når det er klart!
