# CollaboHub · zasady pracy nad interfejsem

## Tryb pracy

- Użytkowniczka samodzielnie weryfikuje zmiany. Domyślnie ogranicz pracę do czytania i edycji lokalnych plików. Nie wykonuj osobnego etapu weryfikacji.
- Bez wyraźnego zlecenia nie uruchamiaj serwerów, aplikacji, przeglądarek, podglądów, testów, kompilacji, linterów ani innych narzędzi sprawdzających. Nie korzystaj z internetu i nie pobieraj zależności. Nie proś o uprawnienia do tych czynności ani nie czekaj na zgodę na testy.
- Wzorce odczytuj z kodu Pomysłów. Wyszukaj odpowiednie klasy, selektory zależne od kontenera i obsługę zdarzeń w lokalnych plikach.
- Przy zmianach wyglądu zachowaj obsługę danych, uprawnienia, linki, kolejność i znaczenie akcji.

## Priorytet projektowy – desktop i laptop

- CollaboHub jest obecnie rozwijany przede wszystkim jako aplikacja webowa na komputery i laptopy.
- Priorytetem jest wygoda obsługi myszką, gładzikiem i klawiaturą.
- Optymalizuj interfejs szczególnie dla szerokości 1280–1920 px, również dla mniejszych ekranów laptopów.
- Wykorzystuj interakcje hover, podpowiedzi, podglądy kontekstowe i skróty klawiaturowe.
- Nie powiększaj przycisków, odstępów i kafelków wyłącznie na potrzeby obsługi dotykowej.
- Nie projektuj dodatkowych wariantów mobilnych ani dedykowanej nawigacji mobilnej bez wyraźnego zlecenia.
- Zachowaj istniejącą responsywność i dostępność interfejsu.
- Projektowanie doświadczenia mobilnego będzie osobnym etapem rozwoju platformy.

## Standard wszystkich zmienianych widoków

Stosuj te zasady również w nowych zakładkach, panelach bocznych, modalach, listach, historii i po ponownym renderowaniu. Ogranicz zmiany do zakresu zadania. Samo dodanie tej instrukcji nie jest zleceniem przebudowy aplikacji.

### Nawigacja i przestrzeń

- Wewnątrz jednego pomysłu nawigacja po lewej ma wspólny kontener, szerokość, odstępy, położenie ikon, wyróżnienie aktywnej pozycji i progi responsywne. Wzorcem jest zakładka Przegląd tego pomysłu. Korzystaj z jej reguł. Jeśli brakuje wspólnej szerokości, wyznacz ją raz na poziomie układu pomysłu na podstawie Przeglądu. Nie wpisuj lokalnych szerokości w modułach.
- Przy tej samej szerokości okna przełączenie między Przeglądem, Zespołem, Zasobami i Zadaniami ma zostawić prawą krawędź nawigacji w tym samym miejscu. Długi tytuł, scrollbar, otwarta historia ani szeroka tablica nie mogą jej ścisnąć. Dla zawartości użyj min-width: 0 i w razie potrzeby przewijania wewnątrz tablicy. Na małych ekranach stosuj wspólny tryb zwinięty.
- W układzie lista i szczegóły wzoruj się na Zasobach pomysłu. Szukaj, filtry i akcje listy mieszczą się nad listą. Szczegóły zaczynają się od tytułu na górze własnej kolumny. Tablica zajmuje całą dostępną przestrzeń roboczą.
- Nie rezerwuj miejsca na puste sekcje opcjonalne. Zapewnij dostępną akcję dodania pierwszego elementu. Menu, podpowiedzi i panele nie mogą ucinać treści ani zasłaniać ostatniego wiersza lub przycisku.

### Typografia

- Odtwarzaj hierarchię według funkcji tekstu. Porównaj w kodzie reguły CSS dla tytułu modułu, tytułu otwartego elementu, nagłówka sekcji, tekstu, metadanych i etykiet z ich odpowiednikami w Zasobach pomysłu. Współdziel klasy lub zmienne dla rodziny, rozmiaru, grubości, interlinii i koloru. Kontrolki dziedziczą typografię aplikacji.
- Wypełniony tytuł jest ciemny w jasnym motywie i czytelny w ciemnym. Kolor pomocniczy służy metadanym i placeholderom. Edytowalność sygnalizuj na hover i focus. Makieta z szarym placeholderem nie określa koloru wpisanego tytułu.
- Zachowaj czytelne zawijanie długich nazw. Nie zmniejszaj lokalnie fontu, aby zmieścić element w jednym wierszu.

### Daty i czas

- Dla zdarzeń i terminów używaj naturalnych polskich określeń względnych, np. „przed chwilą”, „wczoraj”, „za 2 dni”, „3 dni po terminie”. W kalendarzach, polach edycji i porównaniach terminów zachowaj dokładną datę, gdy jest potrzebna do podjęcia decyzji. Odróżniaj datę utworzenia od terminu. Nie oznaczaj ukończonego zadania jako nadal zaległego.
- Każda data względna ma podpowiedź z pełną datą i rokiem oraz godziną, jeśli ją zapisano. Pokaż ją po najechaniu i przy fokusie klawiatury, zapewnij dostęp dotykiem i czytnikiem ekranu. Nie polegaj wyłącznie na systemowym title. Przykład „wczoraj” → „12 grudnia 2026, 23:45”.
- W index.html sprawdź `boardRelativeDateLabel`, `boardRelativeTimeHTML` i `showBoardDateTooltip`. Wykorzystaj wspólny kod i uzupełnij brakujące przypadki, zwłaszcza przyszłe terminy. Zachowaj źródłową datę. Daty bez czasu porównuj jako dni kalendarzowe, bez przesunięcia strefą czasową i bez dopisywania północy. Odświeżaj etykiety po zmianie dnia i powrocie do karty. Nie twórz osobnego zegara dla każdego wiersza.

### Osoby i miniatury profilu

- Domyślnie renderuj każdą rozpoznaną osobę wspólnym komponentem także w podpisach autorów, przy wykonawcach, w fazach, wpisach historii, komentarzach, dokumentach i zaproszeniach. Zachowaj kontekst roli. Na liście zadań wystarczy imię i nazwisko autora bez awatara.
- Kliknięcie nazwiska otwiera profil. Po krótkim najechaniu albo fokusie pokaż istniejącą małą kartę osoby. Użytkownik może przesunąć kursor na kartę i wejść do niej klawiaturą. Zamknij ją po opuszczeniu obu obszarów, przez Escape lub kliknięcie poza. Na dotyku udostępnij podgląd z przejściem do profilu. Pokazuj tylko jedną kartę naraz.
- W index.html sprawdź `boardPersonHoverCardHTML`, `scheduleBoardPersonHover`, `positionBoardPersonHoverCard` i `.board-person-hover-target`. Sprawdź aktywną definicję i obsługę zdarzeń. Wykorzystaj istniejący wygląd, pozycjonowanie i reguły widoczności. Podgląd ma mieścić się w oknie również przy krawędzi i w przewijanym panelu.
- Identyfikuj osobę po ID, jeśli jest dostępne. Nie zgaduj profilu przy niejednoznacznym nazwisku. Dla osoby usuniętej lub niedostępnej zachowaj dozwolony podpis bez martwego linku. Nie pokazuj danych spoza uprawnień użytkownika.
- Kliknięcie osoby w interaktywnym wierszu nie może jednocześnie otworzyć zadania. Nie zagnieżdżaj przycisków ani linków. W polu edycji lub selektorze osób zachowaj podstawową funkcję kontrolki.

### Podgląd i edycja

- Opublikowane obiekty domyślnie otwierają się w trybie podglądu. Edycja ich założeń wymaga świadomego przełączenia trybu ikoną zębatki.
- Tryb edycji zachowuje układ podglądu. Po jego aktywowaniu edytuj pola bezpośrednio w miejscu ich wyświetlania. Wartość lub placeholder otwiera właściwą kontrolkę bez dodatkowych ołówków przy poszczególnych polach. Edytowalność sygnalizuj na hover i focus. Zmiany można zatwierdzić lub anulować.
- Bieżące działania związane z wykonywaniem pracy pozostają dostępne bez przełączania trybu.
- Nowo tworzone obiekty i szkice mogą domyślnie otwierać się w trybie edycji.

### Globalny standard przycisków akcji

- Domyślnie przyciski akcji zawierają wyłącznie ikonę. Każda ikona ma odpowiedni `aria-label` i podpowiedź widoczną po najechaniu oraz przy fokusie klawiatury.
- Przed dodaniem ikony wyszukaj jej odpowiednik w repozytorium i wykorzystaj go z tą samą geometrią, grubością linii, rozmiarem i stylistyką. Nie używaj emoji, znaków Unicode ani przypadkowych zamienników SVG.
- Utrzymuj spójny rozmiar i grubość linii ikon, jednakowy obszar interakcji, wyrównanie do osi grupy, promienie zaokrągleń oraz stany hover, active, focus i disabled. Dla kompaktowej akcji nagłówka stosuj przycisk 36 × 36 px z wyśrodkowaną ikoną 20 × 20 px.
- W akcjach zamknięcia, minimalizacji, zatwierdzenia i dodawania stosuj ikony SVG z istniejącego zestawu. Znaki tekstowe nie mogą ich zastępować.
- Dodawaj mechanizm minimalizacji wyłącznie na wyraźne zlecenie.
- Aktywne filtry oznaczaj kolorem i niewielkim licznikiem.
- Zachowuj tekst w nawigacji, zakładkach, rozwijanych menu oraz przy złożonych lub niejednoznacznych działaniach wymagających wyjaśnienia.
- Stosuj standard podczas kolejnych prac nad danym modułem. Nie usuwaj masowo etykiet z istniejących przycisków.


### Globalny standard płaskich przycisków i interakcji

- Wspólny arkusz `assets/ui/controls.css` definiuje warianty primary, secondary, ghost i danger. Klasy `.btn-p` i `.btn-g` są aliasami primary i secondary. Fiolet głównej akcji to `--ch-action-primary: #633fae`, zgodny z przyciskiem „Utwórz potrzebę” i akcją dodawania zasobu.
- Wszystkie przyciski, także generowane dynamicznie, mają płaskie powierzchnie. Usuń ze źródłowych reguł przycisków gradienty, połysk, wypukłość, cienie wewnętrzne, efekty 3D i animacje zmieniające geometrię. Zachowuj gradienty dekoracyjne poza przyciskami.
- Stosuj czytelne stany `hover`, `active`, `focus-visible` oraz `disabled`, gdy ma zastosowanie. Dotyczy to przycisków, linków, kafelków, wierszy, zakładek, menu i interaktywnych etykiet. W obu motywach zmieniaj subtelnie tło, obramowanie, tekst lub ikonę. Hover głównej akcji delikatnie przyciemnia jej kolor.
- Dopasuj efekt hover do rzeczywistego obszaru interakcji. Linki tekstowe, nazwiska i daty wyróżniaj zmianą koloru lub podkreśleniem. Nie nakładaj na nie automatycznie prostokątnego tła i nie podświetlaj wspólnie kontenera, który zawiera kilka niezależnych elementów interaktywnych.
- Jeśli cały kafelek lub wiersz otwiera ten sam obiekt, użyj jednego elementu do jego otwarcia. Tytuł, ikona statusu i pozostałe nieinteraktywne metadane dziedziczą stany kafelka. Własne stany hover i focus stosuj wyłącznie do oddzielnych akcji o innym działaniu.
- Używaj przejść 120–180 ms z obsługą ograniczonego ruchu. Elementy klikalne otrzymują `cursor: pointer`. Odróżniaj reakcję na najechanie od trwałego zaznaczenia i pozostawiaj czytelny obrys fokusu klawiatury.
- Wprowadzaj interakcje we wspólnych komponentach i poprawiaj konfliktujące deklaracje u źródła, w tym style inline. Kontroluj specyficzność bez dokładania warstw nadpisań i masowego użycia `!important`. Przy ponownym użyciu starszego komponentu dostosuj jego stylistykę do aktualnych standardów.

### Globalny standard okien dialogowych

- Nagłówki okien dialogowych i interfejsów roboczych dzielą bezszeryfową typografię nagłówków sekcji. Szeryfy zachowuj tam, gdzie pełnią świadomą funkcję dekoracyjną.
- Stosuj kompaktowe odstępy, przyciski o spójnej wysokości i standardową ikonę SVG zamknięcia. Akcje destrukcyjne korzystają z wariantu danger.
- W potwierdzeniu utraty danych fokus domyślnie trafia na bezpieczną akcję. Escape i przycisk zamknięcia odrzucają potwierdzenie, przywracając edycję i wprowadzone dane.

### Globalny standard rozmieszczenia akcji

- Akcje dotyczące całego obiektu umieszczaj w prawym górnym rogu jego nagłówka, a akcje sekcji po prawej stronie nagłówka danej sekcji.
- Przyciski jednej grupy wyrównuj do wspólnej osi z jednakowymi odstępami. Nie rozdzielaj powiązanych akcji ani nie dodawaj osobnego wiersza dla przycisku, który mieści się w nagłówku.
- Zachowuj kolejność ikon: rozmowa, historia, edycja, więcej opcji.
- W trybie edycji w miejscu zębatki umieszczaj anulowanie i zatwierdzenie, w tej kolejności. Używaj ikon krzyżyka i znacznika wyboru. Anulowanie ma neutralny styl, a zatwierdzenie jest akcją główną. Utrzymuj tę samą kolejność, kolorystykę i położenie w modułach.
- Grupa akcji nagłówka zachowuje wspólną oś poziomą i wyrównanie do pierwszego wiersza tytułu niezależnie od jego długości i trybu widoku. Zawinięcie tytułu nie przesuwa grupy w pionie.
- Rzadziej używane akcje grupuj w menu kontekstowym. Przy ograniczonej przestrzeni przenoś do niego również akcje drugorzędne, żeby grupa nie zawijała się przypadkowo.
- Przed zmianą rozmieszczenia wyszukaj analogiczny widok w projekcie i zastosuj jego wzorzec. Utrzymuj pozycje i wymiary kontrolek przy najechaniu kursorem oraz po przełączeniu trybu.

## Wspólne wzorce

- Kolory, typografię, odstępy, cienie i promienie bierz z istniejących zmiennych i reguł. Nowe wspólne reguły dodawaj w assets/ui. Uwzględnij arkusz w każdym miejscu użycia.
- Ikonowe przyciski dodawania w nagłówkach Pomysłów korzystają ze wspólnego plusa SVG i klasy `.idea-add-button`. Wzorzec z Zadań ma fioletowe tło, ciemniejszy fiolet na hover oraz nazwę akcji w etykiecie dostępności i podpowiedzi.
- Dodawanie w katalogach korzysta z .catalog-add-button, ikony SVG z Pomysłów, aria-label i podpowiedzi. Przyciski formularzy korzystają ze wspólnych wariantów opisanych poniżej.
- Filtry korzystają z istniejącej obsługi .shared-filter-toggle, .shared-filter-content i .filter-reset-icon. Zachowaj chevron po prawej, liczniki, klawiaturę i stan po ponownym renderze.
- Dla sortowania sprawdź .ch-sort, dla pól wyboru .ch-fields w assets/ui/controls.css, jeśli jest dostępny. Unikaj systemowego wyglądu rozwiniętych kontrolek. Uwzględnij wariant dla przeglądarek bez obsługi base-select. Zachowaj semantykę i obsługę klawiatury.
- Kalendarz zakresu dat znajdziesz w rcFilterCalendar w assets/workspace/resource-catalog.js. Oddziel zależności od danych modułu przed ponownym użyciem. Nie kopiuj całej logiki.
- Przy drugim użyciu nowej kontrolki wydziel wspólny komponent. Jeśli istnieje dev/design-system.html, dodaj przykład oparty na kodzie aplikacji i wskaż źródło. Nie dodawaj biblioteki do nawigacji użytkowników.

## Po zmianach

- Krótko opisz, co zmieniono i w których plikach. Zaznacz, że sprawdzenie działania pozostawiono użytkowniczce. Nie proś jej o potwierdzenie, żeby zakończyć zadanie.
