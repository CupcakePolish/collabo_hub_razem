# CollaboHub · zasady pracy nad interfejsem

## Przed zmianą

- Uruchom serwer z katalogu repozytorium poleceniem `python3 -m http.server 8000 --bind 127.0.0.1`. Otwórz http://127.0.0.1:8000/dev/design-system.html w osobnym profilu testowym. Podglądy modułów korzystają z lokalnego stanu aplikacji.
- Sprawdź bibliotekę i działający odpowiednik w Pomysłach. Wyszukaj w repozytorium jego klasy oraz obsługę zdarzeń. Sprawdź selektory zależne od kontenera.
- Przy zmianach wyglądu zachowaj obsługę danych, uprawnienia, linki, kolejność i znaczenie akcji.

## Wspólne wzorce

- Kolory, typografię, odstępy, cienie i promienie bierz z istniejących zmiennych i reguł. Nowe wspólne reguły dodawaj w assets/ui. Sprawdź, czy arkusz jest ładowany w każdym miejscu użycia.
- Dodawanie w katalogach korzysta z .catalog-add-button, ikony SVG z Pomysłów, aria-label i podpowiedzi. Przyciski formularzy korzystają z .btn-p i .btn-g.
- Filtry korzystają z istniejącej obsługi .shared-filter-toggle, .shared-filter-content i .filter-reset-icon. Zachowaj chevron po prawej, liczniki, klawiaturę i stan po ponownym renderze.
- Dla sortowania sprawdź .ch-sort, dla pól wyboru .ch-fields w assets/ui/controls.css. Unikaj systemowego wyglądu rozwiniętych kontrolek. Sprawdź wsparcie base-select oraz zachowanie w przeglądarkach bez tej funkcji. Zachowaj semantykę i obsługę klawiatury.
- Kalendarz zakresu dat znajdziesz w rcFilterCalendar w assets/workspace/resource-catalog.js. Oddziel zależności od danych modułu przed ponownym użyciem. Nie kopiuj całej logiki.
- Przy drugim użyciu nowej kontrolki wydziel wspólny komponent. W dev/design-system.html dodaj przykład oparty na kodzie aplikacji i wskaż źródło. Nie dodawaj biblioteki do nawigacji użytkowników.

## Weryfikacja

- Obejrzyj jasny i ciemny motyw oraz szerokości 390, 1280 i 1600 px. Sprawdź stany zamknięte, otwarte, hover, focus, wybór, brak wyników, długie etykiety, reset i disabled, gdy mają zastosowanie.
- Sprawdź Tab, Enter, strzałki, Escape, kliknięcie poza menu i powrót fokusu. Przetestuj zmianę danych po wybraniu opcji.
- Uruchom `node --test tests/*.mjs`. Porównaj błędy z wersją bazową. Opisz sprawdzone widoki i ograniczenia.
