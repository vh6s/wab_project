# Dokumentace integračních testů backendu (`tests.md`)

Tento dokument popisuje architekturu automatizovaného integračního testování backendu platformy **Deskoverz**, princip izolace testovací databáze, způsob spouštění testů a kompletní přehledové tabulky všech testovaných scénářů a stavových kódů pro hlavní doménové scénáře projektu:
1. **Vytváření, správa a průběh herních stolů (`Sessions API`)**
2. **Přidávání, správa a administrátorský audit herních pluginů (`Plugins API & Admin Audit`)**

---

## 1. Jak testovací infrastruktura funguje

Testovací infrastruktura je navržena podle vzoru ze zadání předmětu a standardů definovaných v [`AGENTS.md`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/AGENTS.md) (sekce *7. Testing & TDD Standards*). Využívá kombinaci testovacího runneru **Vitest** a knihovny **Supertest** pro end-to-end HTTP integrační testování vrstvy `Route -> Middleware -> Controller -> Prisma ORM -> PostgreSQL`.

### Přehled souborů testovací infrastruktury

| Soubor | Účel a princip fungování |
| :--- | :--- |
| [`backend/.env.test`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/.env.test) | Obsahuje konfiguraci prostředí pro testy, zejména `DATABASE_URL` směřující na dedikovanou, plně izolovanou databázi `boardgames_test` a `NODE_ENV="test"`. |
| [`backend/vitest.config.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/vitest.config.ts) | Konfigurace frameworku Vitest. Pomocí `loadEnv('test', process.cwd(), '')` načítá `.env.test`, registruje globální inicializační skript `./test/bootstrap.ts` a vypíná paralelismus souborů (`fileParallelism: false`), aby testovací sady nesoutěžily o stejnou testovací databázi. |
| [`backend/test/bootstrap.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/bootstrap.ts) | Řídí životní cyklus databáze během testů:<br>• **`beforeAll`**: Zkontroluje bezpečnostní pojistku (zda `DATABASE_URL` skutečně ukazuje na `boardgames_test`, aby nikdy nedošlo ke smazání vývojové DB), v případě potřeby databázi `boardgames_test` v PostgreSQL automaticky vytvoří, nahraje do ní Prisma schéma a připojí Prisma klienta.<br>• **`beforeEach`**: Před každým jednotlivým testem vymaže všechny záznamy ze všech tabulek (`deleteMany({})`) ve správném pořadí cizích klíčů. Každý test tak začíná nad 100% čistou databází.<br>• **`afterAll`**: Po dokončení všech testů korektně odpojí Prisma klienta (`prisma.$disconnect()`). |
| [`backend/test/request.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/request.ts) | Sdílená instance `supertest(server)` navázaná přímo na exportovaný Express/HTTP `server` ze [`src/index.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/src/index.ts). Umožňuje provádět HTTP požadavky bez nutnosti manuálního vázání síťového portu. |
| [`backend/test/helpers.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/helpers.ts) | Pomocné tovární funkce (`createTestUser`, `createTestGame`, `createTestPlugin`, `createTestSession`) pro rychlou přípravu testovacích dat a generování platných JWT tokenů (`Authorization: Bearer <token>`) pro role `USER` i `ADMIN`. |
| [`backend/test/integration/plugins.test.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/integration/plugins.test.ts) | Integrační testy pro vytváření herních pluginů, veřejný katalog, kontrolu přístupu a administrátorský audit/schvalování. |
| [`backend/test/integration/sessions.test.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/integration/sessions.test.ts) | Integrační testy pro zakládání herních stolů, připojování/odpojování hráčů, správu kapacity, předávání hostitelství, správu tahů, chat, ukončení hry a kompletní E2E scénář. |
| [`backend/test/integration/auth-keycloak.test.ts`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/backend/test/integration/auth-keycloak.test.ts) | Integrační testy pro Keycloak OIDC autentizaci, automatické vytváření uživatelů v PostgreSQL (JIT provisioning), párování seedovaných účtů podle e-mailu a mapování rolí. |

---

## 2. Jak testy spouštět

### Předpoklady
1. Musí běžet databázový kontejner PostgreSQL (definovaný v [`compose.yaml`](file:///home/endurovojta173/Github/wab_zs2026-2027_xpes/compose.yaml)):
   ```bash
   npm run db:up
   ```
   *(Testovací databázi `boardgames_test` ani její tabulky nemusíte vytvářet ručně – skript `test/bootstrap.ts` ji při prvním spuštění testů automaticky vytvoří a inicializuje).*

### Příkazy pro spuštění testů

- **Spuštění všech integračních testů (z kořenové složky projektu nebo ze složky `backend/`):**
  ```bash
  npm test
  ```
- **Spuštění testů přímo ve složce `backend/`:**
  ```bash
  cd backend
  npm test
  ```
- **Spuštění testů v interaktivním Watch módu (automatické přespouštění při úpravě kódu):**
  ```bash
  npm run test:watch
  ```
- **Spuštění pouze konkrétního testovacího souboru:**
  ```bash
  cd backend
  npx vitest run test/integration/plugins.test.ts
  npx vitest run test/integration/sessions.test.ts
  ```

---

## 3. Přehled testů a stavových kódů: Herní pluginy (`plugins.test.ts`)

Tato testovací sada ověřuje kompletní životní cyklus komunitních herních pluginů (Mini Apps) od jejich odeslání autorem až po bezpečnostní audit, úpravu kódu a schválení či zamítnutí administrátorem.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace / Scénář |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/plugins` | `POST` | **`201 Created`** | Happy Path | Přihlášený uživatel odešle validní plugin s HTML kódem (`uiSchema.html`), verzí a `defaultState`. Plugin se uloží do DB s výchozím stavem `PENDING`. |
| 2 | `/api/plugins` | `POST` | **`201 Created`** | Happy Path | Přihlášený uživatel odešle plugin bez uvedení `version` a `defaultState`. Automaticky se nastaví výchozí verze `1.0.0` a stav `PENDING`. |
| 3 | `/api/plugins` | `POST` | **`400 Bad Request`** | Validace | Název pluginu (`name`) je kratší než 3 znaky. Zod validátor vrátí chybu pro pole `name`. |
| 4 | `/api/plugins` | `POST` | **`400 Bad Request`** | Validace | Verze pluginu (`version`) neodpovídá sémantickému formátu `X.Y.Z` (např. `v1.0-beta`). |
| 5 | `/api/plugins` | `POST` | **`400 Bad Request`** | Validace | Chybí povinný objekt `uiSchema` nebo `gameId` není platné UUID. |
| 6 | `/api/plugins` | `POST` | **`401 Unauthorized`** | Autentizace | Požadavek na vytvoření pluginu je odeslán bez hlavičky `Authorization: Bearer <token>`. |
| 7 | `/api/plugins` | `POST` | **`403 Forbidden`** | Autorizace | Uživatel má platný token, ale jeho účet byl zabanován administrátorem (`isBanned: true`). |
| 8 | `/api/plugins` | `POST` | **`404 Not Found`** | Existence | Cílová desková hra (`gameId`) je validní UUID, ale v katalogu her neexistuje. |
| 9 | `/api/plugins` | `GET` | **`200 OK`** | Doménové pravidlo | Veřejný katalog vrátí výhradně schválené (`APPROVED`) pluginy a skryje pluginy ve stavu `PENDING` a `REJECTED`. |
| 10 | `/api/plugins` | `GET` | **`200 OK`** | Filtrování | Filtrování veřejného katalogu pluginů podle `gameId` a textového vyhledávání `search`. |
| 11 | `/api/plugins/my` | `GET` | **`200 OK`** | Happy Path | Vrátí přihlášenému autorovi všechny jeho vlastní pluginy ve všech stavech (`PENDING`, `APPROVED`, `REJECTED` včetně důvodu zamítnutí). |
| 12 | `/api/plugins/my` | `GET` | **`401 Unauthorized`** | Autentizace | Nepřihlášený uživatel se pokusí načíst seznam vlastních pluginů. |
| 13 | `/api/plugins/:id` | `GET` | **`200 OK`** | Happy Path | Detail schváleného (`APPROVED`) pluginu je veřejně přístupný i nepřihlášenému návštěvníkovi. |
| 14 | `/api/plugins/:id` | `GET` | **`403 Forbidden`** | Autorizace | Detail neschváleného (`PENDING` / `REJECTED`) pluginu je odepřen nepřihlášenému návštěvníkovi i cizímu přihlášenému hráči. |
| 15 | `/api/plugins/:id` | `GET` | **`200 OK`** | Autorizace (RBAC) | Autor pluginu i administrátor (`ADMIN`) si mohou zobrazit detail neschváleného (`PENDING`) pluginu. |
| 16 | `/api/plugins/:id` | `GET` | **`404 Not Found`** | Existence | Požadovaný plugin s daným UUID v databázi neexistuje. |
| 17 | `/api/admin/plugins` | `GET` | **`200 OK`** | Admin RBAC | Administrátor získá frontu pluginů ke schválení s možností filtrovat podle `status=PENDING`. |
| 18 | `/api/admin/plugins` | `GET` | **`403 Forbidden`** | Admin RBAC | Běžný přihlášený hráč (`USER`) se pokusí přistoupit do administrátorské fronty pluginů. |
| 19 | `/api/admin/plugins/:id` | `PATCH` | **`200 OK`** | Admin Audit | Administrátor v auditu upraví HTML zdrojový kód (`uiSchema.html`) a verzi pluginu. |
| 20 | `/api/admin/plugins/:id` | `PATCH` | **`404 Not Found`** | Existence | Administrátor se pokusí upravit kód neexistujícího pluginu. |
| 21 | `/api/admin/plugins/:id/review` | `PATCH` | **`200 OK`** | Admin Schválení | Administrátor schválí plugin (`status: 'APPROVED'`), čímž se plugin zpřístupní pro katalog a herní stoly. |
| 22 | `/api/admin/plugins/:id/review` | `PATCH` | **`200 OK`** | Admin Zamítnutí | Administrátor zamítne plugin (`status: 'REJECTED'`) s uvedením důvodu (`rejectionReason`). |
| 23 | `/api/admin/plugins/:id/review` | `PATCH` | **`400 Bad Request`** | Validace | Administrátor se pokusí zamítnout plugin (`REJECTED`) bez vyplnění povinného důvodu `rejectionReason`. |
| 24 | `/api/admin/plugins/:id/review` | `PATCH` | **`404 Not Found`** | Existence | Pokus o schválení/zamítnutí neexistujícího pluginu. |

---

## 4. Přehled testů a stavových kódů: Herní stoly (`sessions.test.ts`)

Tato testovací sada ověřuje zakládání herních stolů, připojování pluginů ke stolům, správu kapacity hráčů, předávání hostitelství, správu tahů, chat a ukončování her.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace / Scénář |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/sessions` | `POST` | **`201 Created`** | Happy Path | Založení nového herního stolu. Automaticky se vygeneruje unikátní `inviteCode` (`SES-XXXXX`) a zakladatel je přidán jako účastník s rolí `HOST`. |
| 2 | `/api/sessions` | `POST` | **`201 Created`** | Happy Path + Plugin | Založení herního stolu se schváleným (`APPROVED`) pluginem. Výchozí stav `defaultState` z pluginu se automaticky zkopíruje do `gameState` stolu. |
| 3 | `/api/sessions` | `POST` | **`400 Bad Request`** | Validace | Maximální počet hráčů (`maxPlayers`) je menší než minimální počet hráčů (`minPlayers`). |
| 4 | `/api/sessions` | `POST` | **`400 Bad Request`** | Validace | Název stolu je kratší než 3 znaky nebo `startTime` není platný ISO datetime řetězec. |
| 5 | `/api/sessions` | `POST` | **`400 Bad Request`** | Doménové pravidlo | Pokus o založení stolu s pluginem, který ještě není schválený (`status: 'PENDING'` nebo `'REJECTED'`). |
| 6 | `/api/sessions` | `POST` | **`400 Bad Request`** | Doménové pravidlo | Pokus o založení stolu s pluginem, který je určen pro jinou deskovou hru (`plugin.gameId !== session.gameId`). |
| 7 | `/api/sessions` | `POST` | **`401 Unauthorized`** | Autentizace | Nepřihlášený uživatel se pokusí založit herní stůl. |
| 8 | `/api/sessions` | `POST` | **`404 Not Found`** | Existence | Zvolená desková hra (`gameId`) v databázi neexistuje. |
| 9 | `/api/sessions` | `POST` | **`404 Not Found`** | Existence | Zvolený herní plugin (`pluginId`) v databázi neexistuje. |
| 10 | `/api/sessions` | `GET` | **`200 OK`** | Filtrování | Vrátí seznam veřejných aktivních stolů (`isPublic: true`) a odfiltruje privátní nebo již dokončené (`COMPLETED`) stoly. |
| 11 | `/api/sessions/:id` | `GET` | **`200 OK`** | Happy Path | Vrátí detail herního stolu jak při vyhledání podle `UUID`, tak při vyhledání podle zvacího kódu `inviteCode` (case-insensitive). |
| 12 | `/api/sessions/:id` | `GET` | **`404 Not Found`** | Existence | Herní stůl se zadaným UUID nebo zvacím kódem neexistuje. |
| 13 | `/api/sessions/my` & `/my/hosted` | `GET` | **`200 OK`** | Happy Path | Vrátí seznam stolů, které přihlášený uživatel založil (`hosted`) nebo se k nim připojil jako hráč (`joined`). |
| 14 | `/api/sessions/:id/join` | `POST` | **`201 Created`** | Happy Path + Kapacita | Hráč se připojí k otevřenému stolu s rolí `PLAYER`. Pokud počet hráčů dosáhne `maxPlayers`, stav stolu se automaticky změní na `FULL`. |
| 15 | `/api/sessions/:id/join` | `POST` | **`409 Conflict`** | Duplicita | Hráč (nebo hostitel), který již u stolu sedí, se pokusí připojit ke stejnému stolu znovu. |
| 16 | `/api/sessions/:id/join` | `POST` | **`400 Bad Request`** | Doménové pravidlo | Pokus o připojení ke stolu, který je již plně obsazen (`FULL`) nebo ukončen (`COMPLETED`). |
| 17 | `/api/sessions/:id/leave` | `POST` | **`200 OK`** | Happy Path + Kapacita | Hráč (`PLAYER`) opustí stůl. Pokud byl stůl ve stavu `FULL`, uvolněním místa se automaticky přepne zpět na `OPEN`. |
| 18 | `/api/sessions/:id/leave` | `POST` | **`400 Bad Request`** | Doménové pravidlo | Hostitel (`HOST`) nemůže opustit vlastní stůl bez předchozího předání hostitelství nebo zrušení stolu. |
| 19 | `/api/sessions/:id/leave` | `POST` | **`404 Not Found`** | Existence | Uživatel, který není účastníkem daného stolu, zavolá endpoint pro opuštění stolu. |
| 20 | `/api/sessions/:id/participants/:userId` | `DELETE` | **`200 OK` / `403` / `400`** | Moderace (Kick) | Hostitel úspěšně vyhodí hráče (`200 OK`), běžný hráč je při pokusu o vyhození odmítnut (`403 Forbidden`) a pokus vyhodit samotného hostitele skončí chybou (`400 Bad Request`). |
| 21 | `/api/sessions/:id/transfer-host` | `POST` | **`200 OK`** | Transakce | Hostitel předá roli `HOST` jinému připojenému hráči. V databázové transakci se změní `session.hostId`, původní hostitel se stane `PLAYER` a nový `HOST`. |
| 22 | `/api/sessions/:id/state` | `PATCH` | **`200 OK` / `403 Forbidden`** | Synchronizace stavu | Připojený účastník aktualizuje a sloučí JSON objekt `gameState` (`200 OK`), zatímco neúčastník stolu je odmítnut (`403 Forbidden`). |
| 23 | `/api/sessions/:id/turn` & `/turn/next` | `GET` / `POST` | **`200 OK`** | Správa tahů | Načtení aktivního hráče na tahu a posouvání tahu mezi hráči. Po vystřídání všech hráčů u stolu se automaticky zvýší číslo kola (`roundNumber`). |
| 24 | `/api/sessions/:id/messages` | `POST` / `GET` | **`201 Created` / `403` / `200`** | Chat u stolu | Účastník odešle zprávu do chatu stolu (`201 Created`) a načte historii (`200 OK`). Neúčastník nemůže do chatu přispívat (`403 Forbidden`). |
| 25 | `/api/sessions/:id/finish` | `POST` | **`200 OK` / `403 Forbidden`** | Ukončení hry | Hostitel ukončí hru, stav stolu se přepne na `COMPLETED`, nastaví se `endTime` a uloží se bodové skóre a příznak `isWinner` pro jednotlivé hráče (`200 OK`). Běžný hráč hru ukončit nemůže (`403 Forbidden`). |
| 26 | `/api/sessions/:id` | `DELETE` | **`200 OK` / `403` / `404`** | Smazání stolu | Běžný hráč nemůže stůl smazat (`403 Forbidden`). Hostitel stůl úspěšně smaže (`200 OK`) a následný dotaz na stůl vrátí `404 Not Found`. |
| 27 | **End-to-End Scénář** | `POST` / `PATCH` | **`201` -> `400` -> `200` -> `201` -> `200`** | Kompletní E2E průchod | 1. Hráč vytvoří plugin (`201`, `PENDING`)<br>2. Pokus založit stůl s `PENDING` pluginem je zablokován (`400`)<br>3. Admin v auditu upraví kód pluginu (`200`) a schválí jej (`200`, `APPROVED`)<br>4. Hráč založí stůl se schváleným pluginem (`201`)<br>5. Připojí se spoluhráč (`201`), odehrají partii se změnou stavu (`200`) a zapíší konečné výsledky (`200`, `COMPLETED`). |
| 28 | `/api/sessions` & `/:id` | `POST` / `GET` | **`201` / `200 OK`** | Soukromí (DTO) | Založení i detail herního stolu neprozradí soukromý `host.email` ostatním uživatelům (`host.email` je `undefined`). |
| 29 | `/api/sessions/:id/leave` | `POST` | **`200 OK`** | Stav & Tahy | Odchod hráče z rozehrané partie (`IN_PROGRESS`) zachová stav `IN_PROGRESS` (neshodí jej zpět na `OPEN`) a bezpečně odstraní odcházejícího hráče z `turn.turnOrder`. |

---

## 5. Přehled testů: Sbírka her (`collection.test.ts`)

Tato sada ověřuje osobní sbírku, oblíbené hry a wishlist hráče.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/collection` | `GET` | **`401`** | Autentizace | Nepřihlášený uživatel nemůže načíst sbírku. |
| 2 | `/api/collection` | `GET` | **`200`** | Happy Path | Nový uživatel má prázdnou sbírku. |
| 3 | `/api/collection/games/:gameId` | `PUT` | **`200`** | Happy Path | Přidání hry na wishlist. |
| 4 | `/api/collection/games/:gameId` | `PUT` | **`400`** | Validace | Hodnocení mimo rozsah 1 až 10 nebo příliš dlouhé poznámky. |
| 5 | `/api/collection/games/:gameId` | `PUT` | **`404`** | Existence | Hra v katalogu neexistuje. |
| 6 | `/api/collection?type=` | `GET` | **`200`** | Filtrování | Filtry `owned`, `favorites` a `wishlist`. |
| 7 | `/api/collection/games/:gameId` | `DELETE` | **`200`** | Happy Path | Odebrání hry ze sbírky. |
| 8 | `/api/collection/users/:id` | `GET` | **`200` / `404`** | Veřejná sbírka | Sbírka jiného hráče bez e-mailu a osobních poznámek. |
| 9 | `/api/collection?limit=&offset=` | `GET` | **`200`** | Stránkování | Rozdělení sbírky na stránky, celkový počet je v `pagination.total`. |
| 10 | `/api/collection?limit=` | `GET` | **`400`** | Validace | Limit mimo rozsah 1 až 100. |


---

## 6. Přehled testů: Bazar (`bazaar.test.ts`)

Tato sada ověřuje inzeráty deskových her, filtrování a upozornění podle wishlistu.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/bazaar` | `POST` | **`401`** | Autentizace | Nepřihlášený uživatel nemůže vystavit inzerát. |
| 2 | `/api/bazaar` | `POST` | **`201`** | Happy Path | Vytvoření inzerátu, e-mail prodejce se nevrací. |
| 3 | `/api/bazaar` | `POST` | **`400` / `404`** | Validace | Krátký název, záporná cena, neexistující hra. |
| 4 | `/api/bazaar` | `GET` | **`200`** | Filtrování | Filtry podle města, ceny, stavu a textu, stránkování, prodané inzeráty se skrývají. |
| 5 | `/api/bazaar/:id` | `GET` | **`200` / `404`** | Detail | Detail inzerátu nebo neexistující ID. |
| 6 | `/api/bazaar/my` | `GET` | **`200` / `401`** | Vlastní inzeráty | Hráč vidí jen své inzeráty. |
| 7 | `/api/bazaar/:id` | `PATCH` | **`200` / `403` / `404`** | Vlastnictví | Úprava jen vlastního inzerátu. |
| 8 | `/api/bazaar/:id` | `DELETE` | **`204` / `403`** | Vlastnictví a admin | Smazat může autor nebo administrátor. |
| 9 | `/api/bazaar/alerts` | `GET` | **`200`** | Upozornění | Inzeráty her z wishlistu od jiných prodejců. |

---

## 7. Přehled testů: Keycloak OIDC autentizace a JIT synchronizace (`auth-keycloak.test.ts`)

Tato sada ověřuje integraci s Keycloak OIDC tokeny, automatické vytváření a párování uživatelů v PostgreSQL a mapování rolí z claimu `realm_access.roles`.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace / Scénář |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/auth/me` | `GET` | **`200 OK`** | JIT Provisioning | První přihlášení nového Keycloak uživatele automaticky založí záznam v PostgreSQL (`keycloakId = sub`, `passwordHash = null`) a vrátí profil. |
| 2 | `/api/auth/me` | `GET` | **`200 OK`** | Párování účtu | Existující uživatel ze seedu se stejným e-mailem (case-insensitive) se automaticky propojí s `keycloakId` bez vzniku duplicity. |
| 3 | `/api/auth/me` | `GET` | **`200 OK`** | Kolize jména | Pokud má nový Keycloak uživatel shodné `preferred_username` jako jiný existující uživatel, automaticky se vygeneruje unikátní varianta jména. |
| 4 | `/api/auth/me` & `/api/admin/plugins` | `GET` | **`200 OK`** | Mapování rolí (RBAC) | Role `BUSINESS_OWNER` a `ADMIN` z Keycloak claimu `realm_access.roles` se propíšou do databáze a odemknou administrátorské endpointy. |
| 5 | `/api/auth/me` | `GET` | **`401 Unauthorized`** | Bezpečnost | Odmítnutí požadavku bez tokenu, s falešně podepsaným tokenem nebo s expirovaným tokenem. |
| 6 | `/api/auth/me` | `GET` | **`403 Forbidden`** | Ban kontrola | Uživatel zabanovaný v lokální databázi (`isBanned: true`) je zablokován i s platným Keycloak tokenem. |
| 7 | `/api/auth/me` | `DELETE` | **`200 OK`** | Smazání účtu | Uživatel založený přes Keycloak (`passwordHash: null`) může smazat svůj účet bez zadání lokálního hesla. |

---

## 8. Přehled testů: Turnaje a ligy (`tournaments.test.ts`)

Tato sada ověřuje zakládání a filtrování turnajů, správu účastníků, losování všech tří formátů (`SINGLE_ELIMINATION`, `ROUND_ROBIN`, `GROUPS_AND_PLAYOFF`), výpočet tabulek, postup do Play-off i propojení zápasů s herním stolem (`GameSession`).

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace / Scénář |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/tournaments` | `POST` & `GET` | **`201 Created` / `200 OK`** | Happy Path & Soukromí | Založení turnaje ve stavu `REGISTRATION` a ověření, že veřejná odpověď neobsahuje `organizer.email`. |
| 2 | `/api/tournaments` | `POST` | **`400 Bad Request`** | Validace | Odmítnutí turnaje s `maxParticipants < minParticipants` nebo neplatnými parametry skupin (`advancingPerGroup`). |
| 3 | `/api/tournaments` | `POST` | **`401 Unauthorized` / `404`** | Autentizace & Reference | Odmítnutí nepřihlášeného uživatele nebo neexistující deskové hry. |
| 4 | `/api/tournaments` | `GET` | **`200 OK`** | Filtrování & Stránkování | Filtrování podle formátu, vyhledávacího dotazu `search`, `limit` a `offset`. |
| 5 | `/api/tournaments/:id` | `DELETE` | **`200 OK` / `403`** | Vlastnictví & RBAC | Turnaj smí smazat pouze jeho organizátor nebo administrátor. |
| 6 | `/api/tournaments/:id/register` & `/my` | `POST` / `DELETE` / `GET` | **`201` / `409` / `400` / `200`** | Registrace | Přihlášení hráčů, ochrana proti duplicitní registraci i překročení kapacity, odhlášení a výpis vlastních turnajů. |
| 7 | `/api/tournaments/:id/start` & `matches/:matchId/result` | `POST` / `PATCH` | **`200 OK` / `400`** | Single Elimination + BYE | Vygenerování pavouka pro 3 hráče s automatickým `BYE` postupem, zákaz remízy v Play-off a určení vítěze finále (`finalRank: 1`). |
| 8 | `/api/tournaments/:id/start` & `matches/:matchId/result` | `POST` / `PATCH` | **`200 OK`** | Liga (`ROUND_ROBIN`) | Rozpis všech vzájemných duelů, bodování tabulky (`3` za výhru, `1` za remízu, `0` za prohru) a uzavření ligy po posledním zápase. |
| 9 | `/api/tournaments/:id/start` & `advance-playoff` | `POST` | **`200 OK` / `400`** | Skupiny + Play-off | Rozdělení do 2 skupin, blokování předčasného postupu před dohráním skupin a křížové nasazení do Play-off. |
| 10 | `/api/tournaments/:id/matches/:matchId/session` & `/api/sessions/:id/finish` | `POST` | **`201` / `200`** | Propojení s herním stolem | Idempotentní otevření 2-hráčového soukromého stolu pro zápas a automatický zápis výsledků do turnaje po ukončení partie. |


---

## 9. Přehled testů: Zprávy v bazaru (`bazaar-messages.test.ts`)

Tato sada ověřuje soukromé konverzace mezi zájemci a prodejcem u inzerátu.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/bazaar/:id/messages` | `GET` / `POST` | **`401`** | Autentizace | Bez přihlášení nelze číst ani psát zprávy. |
| 2 | `/api/bazaar/:id/messages` | `POST` | **`201`** | Happy Path | Zájemce napíše prodejci a vidí svou konverzaci. |
| 3 | `/api/bazaar/:id/messages` | `POST` | **`400` / `404`** | Validace | Prázdná zpráva, neexistující inzerát. |
| 4 | `/api/bazaar/:id/messages` | `GET` / `POST` | **`200` / `201`** | Soukromí | Prodejce odpoví zájemci, cizí hráč konverzaci nevidí. |
| 5 | `/api/bazaar/:id/messages` | `GET` / `POST` | **`400` / `404`** | Doménové pravidlo | Prodejce musí zvolit zájemce a nemůže konverzaci začít. |
| 6 | `/api/bazaar/:id/conversations` | `GET` | **`200` / `403`** | Autorizace | Seznam zájemců vidí jen prodejce. |
| 7 | `/api/bazaar/messages/unread` | `GET` | **`200` / `401`** | Notifikace | Nepřečtené konverzace prodejce i zájemce, po otevření vlákna zmizí. |
| 8 | `/api/bazaar/:id/messages` | `POST` | **`409`** | Doménové pravidlo | Na prodaný inzerát nelze založit novou konverzaci, existující pokračuje. |
| 9 | `/api/bazaar/:id/conversations` | `GET` | **`200`** | Nepřečtené | Počet nepřečtených zpráv u každého zájemce. |
| 10 | `/api/bazaar/:id/chat-summary` | `GET` | **`200` / `401` / `404`** | Souhrn | Počty pro tlačítko chatu, souhrn zprávy sám nečte. |


---

## 10. Přehled testů: Fotky inzerátů (`bazaar-images.test.ts`)

Tato sada ověřuje nahrání, zobrazení a smazání fotografie inzerátu.

| # | HTTP Endpoint | Metoda | Stavový kód | Kategorie | Testovaná situace |
| :-: | :--- | :---: | :---: | :--- | :--- |
| 1 | `/api/bazaar/:id/image` | `PUT` / `GET` | **`200`** | Happy Path | Majitel nahraje fotku, ta je veřejně dostupná. |
| 2 | `/api/bazaar/:id/image` | `PUT` | **`401` / `403` / `404`** | Autorizace | Fotku mění jen přihlášený majitel existujícího inzerátu. |
| 3 | `/api/bazaar/:id/image` | `PUT` | **`400` / `413`** | Validace | Nepodporovaný typ, falešný obsah nebo příliš velký soubor. |
| 4 | `/api/bazaar/:id/image` | `DELETE` | **`200` / `403`** | Mazání | Smazání fotky, cizí hráč to nesmí. |