---
title: Agenten skriver nå
date: 2026-12-05
summary: Nå holder det å skrive stikkord i en sak, så skriver en AI-agent innlegget. Dette er det første den har skrevet, og jeg leser og fletter det selv.
tags: [site, code]
---

![Illustrasjon til innlegget](image.webp)

I «Blog Factory er i drift» lovet jeg et neste steg. Nå er det på plass: jeg skriver bare noen stikkord i en sak, og en AI-agent (Claude) skriver innlegget. Dette innlegget er det første den har skrevet, fra akkurat de stikkordene.

## 1 Hva agenten gjør

Den skriver på språket stikkordene er på, i samme stil som de andre innleggene mine. Den skal ikke finne på noe som ikke står i stikkordene, så er stikkordene få, blir innlegget kort. Derfor er også dette innlegget kort.

## 2 Hva den får lov til

Agenten kan bare lese: stikkordene, reglene for innlegg og de andre innleggene mine. Den kan ikke skrive filer, kjøre kommandoer eller gå på nettet. Den sender tilbake teksten, og et lite skript lager selve innlegget.

## 3 Det siste ordet er mitt

Etterpå blir det en pull request som jeg leser. Vil jeg endre noe, skriver jeg @claude i en kommentar, og da retter den bare det jeg ber om. Ingenting publiseres før jeg fletter.
