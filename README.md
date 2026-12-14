# 🎲 Deskoverz – Komunitní platforma pro deskové hry

Webová platforma pro hráče, herní skupiny i deskoherní kluby/herny. Nabízí rozsáhlý katalog deskových her (142 000+ titulů z BGG datasetu), zakládání herních stolů s real-time chatem a videohovory, systém komunitních herních pluginů (sandboxované HTML/JS Mini Apps s administrátorským auditem), osobní sbírku her a bazar.

---

## 🛠️ Technologický stack

- **Frontend:** React 19, TypeScript, Vite, TanStack Router, Tailwind CSS, `keycloak-js`, Socket.IO Client
- **Backend:** Node.js, Express 5, TypeScript, Prisma ORM, PostgreSQL 16, `jose` (JWKS), Socket.IO, Zod, Swagger UI
- **Autentizace (Identity Provider):** Keycloak 26 (OpenID Connect / OAuth 2.0 + PKCE)
- **Testování:** Vitest + Supertest nad izolovanou testovací databází (`boardgames_test`)

Podrobný instalační návod naleznete v [`SETUP.md`](SETUP.md) a kompletní dokumentaci 94 integračních testů v [`tests.md`](tests.md).

---

## 🚀 Rychlé spuštění projektu

### Varianta A: Celý systém jedním příkazem v Dockeru (doporučeno)

```bash
docker compose up --build
```

Tento jediný příkaz automaticky spustí a propojí celý systém v kontejnerech:
- **PostgreSQL** (`:5432`) a jednorázovou inicializaci databáze (`db-init` – aplikuje Prisma schéma a při prvním startu nahraje kompletní katalog her i ukázková data; při dalších startech se seed automaticky přeskočí)
- **Keycloak** (`http://localhost:8080`) s automatickým importem realmu `boardgames` a vývojových účtů
- **Backend API + Socket.IO** (`http://localhost:4000`, Swagger na `http://localhost:4000/api-docs`)
- **Frontend SPA + Nginx proxy** (`http://localhost:3000`)

*(Pro spuštění na pozadí použijte `docker compose up -d --build`, pro zastavení `docker compose down`.)*

### Varianta B: Lokální vývoj (hot-reload + integrační testy)

```bash
# 1. Spustit pouze PostgreSQL (:5432) a Keycloak (:8080) v Dockeru
npm run db:up

# 2. Vytvořit konfiguraci backendu z šablony
cp backend/.env.template backend/.env

# V backend/.env nastavte DATABASE_URL podle compose.yaml:
# DATABASE_URL="postgresql://postgres:password@localhost:5432/boardgames?schema=public"
# Nahraďte také zástupnou hodnotu JWT_SECRET vlastním náhodným 256bitovým klíčem.

# 3. Nainstalovat závislosti (kořen, backend, frontend)
npm run install:all

# 4. Propíchnout Prisma schéma a nahrát počáteční data
npm run db:push
npm run db:seed

# 5. Spustit backend (:4000) a frontend (:3000) současně
npm run dev

# 6. Spustit všechny integrační testy
npm test
```

---

## 🔐 Jak funguje přihlašování přes Keycloak (OIDC + PKCE)

Autentizace a správa uživatelských účtů v aplikaci **Deskoverz** je kompletně delegována na samostatný Identity Provider **Keycloak** využívající standard **OpenID Connect (OIDC)** s tokem **Authorization Code Flow + PKCE (`S256`)**.

### Proč Keycloak?
- **Hesla se nikdy neukládají ani nezpracovávají v naší aplikaci:** Backend ani databáze Deskoverz nikdy nevidí heslo uživatele (sloupec `users.passwordHash` je pro účty z Keycloaku `null`).
- **Bezpečný standard OAuth 2.0 / OIDC:** Přihlašovací i registrační formulář obsluhuje přímo Keycloak. Tokeny jsou podepisovány asymetrickým klíčem (**RS256**) – soukromý klíč má pouze Keycloak, náš backend má jen veřejný klíč.
- **Centrální správa rolí (RBAC):** Role (`USER`, `BUSINESS_OWNER`, `ADMIN`) jsou spravovány v Keycloaku a automaticky synchronizovány do PostgreSQL.

---

### Architektura a tok přihlášení krok za krokem

```mermaid
sequenceDiagram
    autonumber
    actor Hrac as Hráč (Prohlížeč)
    participant FE as React Frontend (keycloak-js)
    participant KC as Keycloak (:8080)
    participant BE as Express Backend (:4000)
    participant DB as PostgreSQL (:5432)

    Hrac->>FE: Otevře aplikaci / klikne na "Přihlášení"
    FE->>KC: Přesměrování na /protocol/openid-connect/auth (PKCE S256)
    Hrac->>KC: Zadá jméno/e-mail a heslo (nebo se zaregistruje)
    KC-->>FE: Redirect zpět s jednorázovým auth kódem (?code=...)
    FE->>KC: Výměna kódu + PKCE verifieru za Access Token (RS256) a Refresh Token
    FE->>BE: GET /api/auth/me (Authorization: Bearer <Access Token>)
    BE->>KC: Stažení a nacachování veřejných klíčů JWKS (/certs)
    BE->>BE: Kryptografické ověření RS256 podpisu, expirace a issueru (knihovna jose)
    BE->>DB: JIT synchronizace uživatele podle keycloakId (sub) nebo e-mailu + role
    DB-->>BE: Lokální záznam User (UUID, username, role, isBanned)
    BE-->>FE: 200 OK { user }
```

#### 1. Frontend (`keycloak-js`)
- **[`frontend/src/lib/keycloak.ts`](frontend/src/lib/keycloak.ts):** Vytváří jedinou (singleton) instanci `Keycloak` pro realm `boardgames` a veřejného klienta `deskoverz-frontend`.
- **[`frontend/src/context/AuthContext.tsx`](frontend/src/context/AuthContext.tsx):**
  - Při spuštění aplikace zavolá `keycloak.init({ onLoad: 'check-sso', pkceMethod: 'S256', checkLoginIframe: false })`. Pokud už uživatel má aktivní SSO relaci v Keycloaku, přihlásí se automaticky bez nutnosti znovu zadávat heslo.
  - Po přihlášení uloží získaný Access Token do API klienta (`api.setToken(keycloak.token)`) a zavolá `GET /api/auth/me` pro načtení lokálního profilu hráče.
  - **Automatická obnova tokenu:** Access Token má krátkou platnost. Přes `keycloak.onTokenExpired` a pravidelný interval (každých 30 sekund) frontend volá `keycloak.updateToken(60)`, čímž tiše obnovuje token pomocí Refresh Tokenu, aniž by uživatele odhlásil.
  - Metody `login()`, `register()` a `logout()` spouštějí odpovídající akce Keycloaku (`keycloak.login`, `keycloak.register`, `keycloak.logout`).
- **[`frontend/src/components/Navbar.tsx`](frontend/src/components/Navbar.tsx), [`login.tsx`](frontend/src/routes/login.tsx), [`register.tsx`](frontend/src/routes/register.tsx):** Tlačítka *Přihlášení* a *Registrace* rovnou přesměrují na Keycloak. Odkazy na `/login` a `/register` z jiných částí aplikace přesměrování spustí automaticky.

#### 2. Backend: Ověřování tokenů (JWKS) bez nutnosti dotazovat Keycloak u každého requestu
- **[`backend/src/services/keycloak-auth.service.ts`](backend/src/services/keycloak-auth.service.ts):**
  - Každý chráněný REST požadavek ([`backend/src/middlewares/auth.ts`](backend/src/middlewares/auth.ts)) i WebSocket připojení ([`backend/src/realtime/socket.ts`](backend/src/realtime/socket.ts)) posílá hlavičku `Authorization: Bearer <Access Token>`.
  - Funkce `verifyAccessToken()` používá knihovnu **`jose`** (`createRemoteJWKSet` + `jwtVerify`), která si jednou stáhne veřejné klíče z `http://localhost:8080/realms/boardgames/protocol/openid-connect/certs`, uloží je do paměti (cache) a lokálně ověří:
    1. kryptografický podpis **RS256**,
    2. platnost tokenu (`exp`),
    3. správného vydavatele (`iss === "http://localhost:8080/realms/boardgames"`).

#### 3. Just-In-Time (JIT) synchronizace uživatelů do PostgreSQL
Aplikace stále potřebuje lokální záznamy v tabulce `users` v PostgreSQL, protože na `User.id` navazují cizí klíče (herní stoly, účastníci, chat, sbírka her, pluginy, bazar). O bezproblémové propojení se stará `authenticateAndSyncUser()`:
1. **Vyhledání podle `keycloakId` (`sub`):** Každý uživatel v Keycloaku má neměnné UUID v claimu `sub`. Pokud již v PostgreSQL záznam s tímto `keycloakId` existuje, použije se a případně se aktualizuje role z Keycloaku.
2. **Spárování podle e-mailu:** Pokud se přihlásí předpřipravený účet ze seedu (který ještě nemá `keycloakId`), vyhledá se podle e-mailu (case-insensitive) a automaticky se spáruje doplněním `keycloakId` – nevznikají duplicity.
3. **Automatické založení nového hráče (JIT Provisioning):** Pokud se uživatel právě nově zaregistroval v Keycloaku a v naší databázi ještě neexistuje, backend mu při prvním API požadavku (`GET /api/auth/me`) automaticky vytvoří záznam v tabulce `users` (`passwordHash: null`). Pokud by jeho `preferred_username` kolidovalo s jiným hráčem, automaticky se k němu připojí unikátní přípona.
4. **Mapování rolí a kontrola banů:** Role se čtou z Keycloak claimu `realm_access.roles` v pořadí priority `ADMIN` > `BUSINESS_OWNER` > `BUSINESS_EMPLOYEE` > `USER`. Zároveň zůstává plně funkční lokální ban v PostgreSQL (`isBanned: true` vrátí `403 Forbidden` i s platným Keycloak tokenem).

---

### Konfigurace Keycloaku v Dockeru a předvytvořené účty

Keycloak běží jako součást [`compose.yaml`](compose.yaml) na adrese **[http://localhost:8080](http://localhost:8080)** a při prvním startu automaticky naimportuje konfiguraci ze souboru **[`keycloak/realm-export.json`](keycloak/realm-export.json)**:

| Položka | Hodnota |
| :--- | :--- |
| **URL Keycloaku** | `http://localhost:8080` |
| **Administrace Keycloaku (Master Realm)** | `admin` / `admin` |
| **Realm aplikace** | `boardgames` |
| **OIDC Client ID (Frontend SPA)** | `deskoverz-frontend` (veřejný klient, PKCE `S256`) |
| **Povolené Redirect URI** | `http://localhost:3000/*`, `http://localhost:5173/*` |

#### Předvytvořené vývojové účty (heslo pro všechny: `Password123`)

| Uživatelské jméno | E-mail | Role |
| :--- | :--- | :--- |
| `admin` | `admin@boardgames.cz` | `ADMIN` |
| `honza_deskovkar` | `honza@kostky.cz` | `USER` |
| `klara_dice` | `klara@deskohry.cz` | `USER` |
| `bohemia_boards_and_brews` | `info@bohemia-boards.cz` | `BUSINESS_OWNER` |
| `geekarna_praha` | `kontakt@geekarna.cz` | `BUSINESS_OWNER` |

*(V Keycloaku je zapnutá samoobslužná registrace – na přihlašovací obrazovce si může kdokoliv kliknutím na **Register** vytvořit úplně nový účet s výchozí rolí `USER`.)*

---

### Jak to funguje v automatizovaných testech (`npm test`)

Aby nebylo nutné během spouštění integračních testů (`Vitest`) komunikovat s živým Keycloak kontejnerem, přepíná se funkce `verifyAccessToken()` v režimu `NODE_ENV="test"` na deterministické ověřování testovacích JWT tokenů podepsaných přes `JWT_SECRET`.

Díky tomu:
- Všech **94 integračních testů** (včetně dedikované sady [`backend/test/integration/auth-keycloak.test.ts`](backend/test/integration/auth-keycloak.test.ts), která testuje JIT provisioning, párování e-mailem, kolize jmen, mapování rolí, expirované/falešné tokeny i bany) běží rychle a 100% izolovaně proti testovací databázi `boardgames_test`.
