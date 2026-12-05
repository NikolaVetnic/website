---
title: Agenten skriver nå
date: 2026-12-05
summary: "Steget jeg lovet i «Blog Factory er i drift» er på plass: jeg skriver stikkord i en sak, og en AI-agent skriver innlegget. Dette er det første den har skrevet."
tags: [site, code]
---

![En tegnet fabrikk med stripete skorsteiner som sender ut hvit røyk, omgitt av busker](image.webp)

Dette er en oppfølger til [Blog Factory er i drift](/blog/blog-factory-er-i-drift): steget jeg lovet der er nå på plass. Nå holder det at jeg skriver stikkord i en sak, så skriver en AI-agent (Claude) innlegget. Dette innlegget er det første den har skrevet, fra akkurat de stikkordene.

## 1 Hva agenten gjør

Den skriver på språket stikkordene er på, i samme stil som de andre innleggene mine. Den skal ikke finne på noe som ikke står i stikkordene.

## 2 Hva agenten ikke kan

Agenten kan bare lese: stikkordene, reglene for innlegg og de andre innleggene mine. Den kan ikke skrive filer, kjøre kommandoer eller gå på nettet. Den sender tilbake teksten, og et lite skript lager selve innlegget.

## 3 Det siste ordet

Etterpå blir det en pull request som jeg leser. Vil jeg endre noe, skriver jeg @claude i en kommentar, og den retter bare det jeg ber om.

Det siste ordet er fortsatt mitt: ingenting publiseres før jeg fletter.

Nå kan jeg også be om endringer ved å skrive @claude i en kommentar på pull requesten. Agenten endrer da bare det jeg ber om, og legger endringen på samme gren.
