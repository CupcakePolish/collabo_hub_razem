# collabo_hub_razem
Platforma demokratycznej współpracy dla organizacji: tablice pomysłów, wielofazowe głosowania, lazy consensus i koordynacja zadań. Tworzona z myślą o Partii Razem — nieoficjalna, niezwiązana formalnie z partią.

## Spójność plików publikowanych na GitHub Pages

Po zmianie pliku JS lub CSS dołączonego z `index.html` uruchom `node scripts/version-assets.mjs` i zapisz zmiany skryptu lub arkusza razem ze zaktualizowanym HTML w tym samym commicie. Parametr `v` zmienia adres po zmianie zawartości, a `integrity` pozwala przeglądarce odrzucić plik o innej zawartości. `node --test tests/app-startup.test.mjs` sprawdza sumy, kolejność zależności i zachowanie startu po błędzie pliku.

Po zakończeniu wdrożenia otwórz katalog zasobów, bezpośredni adres szczegółów zasobu, mapę „O platformie”, głosowania, zadania i spotkania. Sprawdź widoczny układ oraz konsolę po odświeżeniu każdej trasy. Przy zgłoszeniu błędu ładowania zachowaj adres zasobu, status odpowiedzi i komunikat z zakładki Network przed kolejnym odświeżeniem.
