# MeritGate

**Protocolo de Reputación Verificable para Eventos, Control de Acceso para Organizadores Curados y Registro de Acreditaciones Auditado con IA en Stellar Soroban**

[![MeritGate CI](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml/badge.svg)](https://github.com/pablosebastiangomez-dev/MeritGate/actions/workflows/ci.yml)

- **Repositorio:** `https://github.com/pablosebastiangomez-dev/MeritGate`
- **Aplicación en Producción (Vercel):** `https://frontend-roan-one-69.vercel.app`
- **Contrato Core Activo en Testnet (`v1.20`):** `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` ([Stellar Lab](https://lab.stellar.org/r/testnet/contract/CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK))
- **Desafío Independiente — La Bóveda (`5,555 XLM` Testnet):** `CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL` ([Stellar Expert](https://stellar.expert/explorer/testnet/contract/CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL) · [Abrir `/boveda`](https://frontend-roan-one-69.vercel.app/boveda))
- **Contacto de Soporte:** `pablosebastian.gomez@bue.edu.ar`

---

## 1. ¿Qué es MeritGate?

- **Demo en vivo (Vercel):** https://frontend-roan-one-69.vercel.app
- **Repositorio:** https://github.com/pablosebastiangomez-dev/MeritGate

**MeritGate** es un protocolo sobre **Stellar Soroban** y una aplicación web de acceso, reputación verificable y **dashboard de inscripciones** que permite a organizadores de eventos curados aplicar reglas de reputación portable (`Oro`, `Plata`, `Nuevo`, `Restringido`) en puerta, gestionar inscripciones de asistentes (`Adentro`, `Pendiente`, `Rechazado`), ejecutar evaluaciones post-evento auditadas con IA ancladas mediante hashes SHA-256, y liquidar micro-comisiones por asistente validado en **Stellar Testnet** una vez agotado el cupo gratuito inicial del organizador (`5 → 3`).

- **Acceso separado por rol y cero jerga cripto en pantallas principales:** Interfaz en español claro y cotidiano (`Bienvenido a MeritGate.`), autenticación real con RBAC fail-closed resuelto en servidor (Supabase Auth + `user_roles` con RLS intacta), dashboard **Mis Inscripciones** para asistentes y cajón `Opciones técnicas` colapsado por defecto en el pie de página.
- **Alcance Testnet y cero custodia de claves privadas:** Todas las operaciones on-chain corren en **Stellar Testnet**. Las simulaciones de solo lectura contra Soroban RPC se ejecutan sin comisiones y sin claves; la conexión de billetera y los pagos en Testnet (`memo: SHIP-S97KF8`) delegan la firma estrictamente a **Freighter**.

### ¿Cómo se usa?

1. **Acceso por rol:** Entrá a [https://frontend-roan-one-69.vercel.app](https://frontend-roan-one-69.vercel.app) e iniciá sesión con contraseña o enlace mágico; el servidor resuelve tu rol y te lleva automáticamente a la **Vista Asistente** o al **Panel de Organizador**.
2. **Asistente:** Consultá tu pase personal y código QR efímero, seguí tus solicitudes en el dashboard **Mis Inscripciones** (*Adentro*, *Pendiente*, *Rechazado*) e inscribite desde **Próximos Encuentros** (*Inscribirme* si cumplís el nivel requerido o *Restringido* en caso contrario).
3. **Organizador:** Creá y gestioná eventos, acreditá asistentes en puerta con el escáner QR, ejecutá evaluaciones post-evento auditadas con IA y desplegá el cajón **Opciones técnicas** en el pie de página para inspeccionar Soroban Testnet o firmar pagos con **Freighter**.

---

## 2. Capturas de Pantalla

Todas las capturas se sirven directamente desde [`./frontend/public/screenshots/`](./frontend/public/screenshots/):

### Selector Inicial de Rol MVP (`Bienvenido a MeritGate.`)
![Pantalla inicial de MeritGate con las opciones Soy organizador y Soy asistente](./frontend/public/screenshots/01-role-entry-gate.png)
*Pantalla de bienvenida limpia y agnóstica del evento, con estrictamente dos elecciones de perfil (`Soy organizador` vs. `Soy asistente`), aviso transparente del selector temporal de MVP y acceso directo a `Privacidad y Términos`.*

### Panel de Organizador (`Panel de Organizador`)
![Panel de Organizador de MeritGate con tarjeta en vivo de Meridian Builders BA y módulos operativos](./frontend/public/screenshots/02-organizer-dashboard.png)
*Consola en 2 niveles con progreso de acreditaciones en puerta en tiempo real (`Meridian Builders · BA`), pases de invitados pseudonimizados, cupo gratuito de eventos (`4 de 5 disponibles`), selector en línea de nivel mínimo de acceso (`Nuevo / Plata / Oro`), acceso a evaluación post-evento y cajón colapsado `Opciones técnicas` en el pie de página.*

### Pase Personal de Asistente (`Mi Pase de Asistente`)
![Pase Personal de Asistente de MeritGate mostrando tarjeta dorada PASE PERSONAL, próximos encuentros e historial de asistencia](./frontend/public/screenshots/03-attendee-pass.png)
*Vista estrictamente confidencial del pase personal: muestra el nivel propio del asistente (`Nivel Oro`, `94/100`, `9` asistencias confirmadas), los eventos habilitados (`Próximos Encuentros`) y su historial personal (`Mi Historial de Asistencia`) sin exponer puntajes ni evaluaciones de terceros.*

---

## 3. Cómo Correrlo en Local (~5 Minutos)

### Requisitos Previos
- **Node.js `20+`** y **`npm`** (probado con Node 22)
- **Git**
- *(Opcional)* Extensión de navegador **[Freighter Wallet](https://www.freighter.app/)** configurada en **Stellar Testnet** para probar la conexión de billetera y los pagos en Testnet
- *(Opcional, solo si compilás contratos)* Toolchain de Rust + `stellar-cli` (`contracts/merit_gate`)

### Instalación Paso a Paso

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/pablosebastiangomez-dev/MeritGate.git
   cd MeritGate
   ```

2. **Instalar las dependencias del frontend:**
   ```bash
   npm --prefix frontend install
   ```

3. **Configurar variables de entorno de forma segura (opcional — los valores por defecto de Testnet `v1.20` funcionan listos para usar):**
   El frontend carga automáticamente el Contract ID y el Event ID activos de la versión `v1.20` en Stellar Testnet desde [`frontend/src/config/testnetDeployments.json`](./frontend/src/config/testnetDeployments.json). Si querés sobreescribir endpoints RPC o direcciones en local, copiá la plantilla a un archivo `.env.local` ignorado por Git:
   ```bash
   # macOS / Linux
   cp frontend/.env.example frontend/.env.local

   # Windows PowerShell
   Copy-Item frontend/.env.example frontend/.env.local
   ```
   > **Regla de seguridad:** Nunca commitees `.env` ni `.env.local` (ambos están ignorados en `.gitignore`) y nunca guardes claves privadas, frases semilla, API keys de LLM ni claves `service_role` de Supabase en variables `VITE_*`.

4. **Verificar tipado TypeScript y build de producción:**
   ```bash
   npm --prefix frontend run lint
   npm --prefix frontend run build
   ```

5. **Iniciar el servidor de desarrollo local:**
   ```bash
   npm --prefix frontend run dev
   ```
   Abrí **`http://localhost:5173`** en tu navegador. Desplegá **`Opciones técnicas`** en el pie de página para inspeccionar lecturas en vivo contra Soroban Testnet RPC, conectar **Freighter** o enviar un pago en Testnet (`SHIP-S97KF8`).

---

## 4. Cómo se Conecta MeritGate a Stellar (Cero Custodia de Claves Privadas)

```mermaid
flowchart TD
    UI["Frontend React + Vite<br/>meritgate-frontend"]

    UI -->|"1. Simulaciones RPC<br/>0 fees · 0 claves"| RPC["Soroban Testnet RPC<br/>Contrato v1.20 · CDQXXK...FSVK"]
    UI <-->|"2. Conexión y firma XDR<br/>sin custodia de claves"| FR["Freighter Wallet<br/>@stellar/freighter-api"]
    UI <-->|"3. Saldo XLM y pago<br/>memo: SHIP-S97KF8"| HOR["Horizon Testnet API<br/>horizon-testnet.stellar.org"]
    HOR -.->|"4. Auditoría pública<br/>txHash y ledger"| EXP["Stellar Expert<br/>Explorador Testnet"]
```

- **Estado On-Chain de Solo Lectura:** `sorobanClient.ts` simula `get_config`, `get_organizer`, `get_event`, `get_attendee` y `check_eligibility` contra Soroban Testnet RPC utilizando cuentas de simulación sin fondos (`Account(pubKey, '0')`).
- **Firma Delegada vía Freighter:** `stellarWallet.ts` utiliza `@stellar/freighter-api` (`isConnected`, `isAllowed`, `getAddress`, `getNetwork`, `signTransaction`) para que las claves privadas jamás salgan de la extensión Freighter del usuario.
- **Verificación en Horizon y Stellar Expert:** Los saldos de XLM en Testnet y los envíos de `Operation.payment` se procesan vía Horizon Testnet, devolviendo un `txHash` verificable enlazado directamente a **Stellar Expert**.

---

## 5. Invariantes Principales del Protocolo y Reglas Financieras

| Invariante | Especificación | Capa de Ejecución |
| :--- | :--- | :--- |
| **Niveles Canónicos de Reputación** | Cuatro estados ordenados: `Restricted (0) < New (1) < Silver (2) < Gold (3)`. Las direcciones no registradas inician por defecto en `New` (`trust_score = 50`). | Soroban (`Tier` enum) |
| **Exclusión Automática en Check-In y Escalamiento a 3 Strikes** | Los asistentes marcados como `Restricted` o con `tier.rank() < event.min_tier.rank()` son rechazados on-chain. Los intentos repetidos de ingreso excluido (`>= 3`) registrados vía `record_exclusion_attempt` escalan automáticamente al asistente a `Tier::Restricted` con `trust_score <= 25`. | Soroban (`validate_checkin`, `record_exclusion_attempt`) |
| **Rehabilitación Auditada** | Los asistentes en estado `Restricted` no pueden ser re-evaluados hasta ser rehabilitados mediante `rehabilitate_attendee`, que exige un `audit_hash` de 32 bytes distinto de cero, restaura `Tier::New` (`trust_score = 50`) y reinicia `excluded_attempts = 0`. | Soroban (`rehabilitate_attendee`) |
| **Ciclo de Vida de Organizadores Curados y Cupo `5 → 3`** | Los organizadores requieren aprobación manual del administrador antes de crear eventos o validar acreditaciones. Los primeros adoptantes reciben `5` eventos gratuitos; los organizadores estándar reciben `3`. La revocación bloquea de inmediato la creación de eventos y las acreditaciones. | Soroban (`approve_organizer`, `revoke_organizer`, `create_event`) |
| **Congelamiento de Ciclo de Vida del Evento** | Los organizadores cierran eventos finalizados mediante `close_event` con un `closing_hash` de 32 bytes distinto de cero, congelando check-ins posteriores, registros de exclusión, liquidaciones de comisiones y asignaciones de co-organizadores (`EventAlreadyClosed`). | Soroban (`close_event`) |
| **Co-Organizadores Delegados por Evento (`v1.20`)** | El `admin` de la plataforma o el `organizer` titular del evento puede asignar co-organizadores delegados a un evento abierto vía `assign_event_co_organizer` con un `assignment_hash` de 32 bytes distinto de cero. Rechaza eventos cerrados (`EventAlreadyClosed`), auto-asignación (`InvalidInput`) y duplicados (`AlreadyAssigned = 14`); se persiste bajo `DataKey::EventCoOrganizer(event_id, co_organizer)` y se consulta con `get_event_co_organizer`. | Soroban (`assign_event_co_organizer`, `get_event_co_organizer`) |
| **Comisiones SAC por Asistente Validado** | Mientras `free_events_remaining > 0`, los eventos operan con comisión `0`. Cuando el cupo llega a `0`, los eventos requieren `allow_fee_mode = true` y fijan `fee_per_checkin`. Las comisiones se liquidan atómicamente a `treasury` vía `token::Client::transfer`, tanto por check-in (`validate_checkin`) como en lotes idempotentes (`settle_validation_fee`). | Soroban (`token::Client::transfer`, `settle_validation_fee`) |
| **Anclaje Determinístico de Auditoría IA** | Las reseñas post-evento del organizador pasan por validación de esquema Zod, amortiguación de sesgo emotivo/afinidad y aislamiento de prompt-injection (`<untrusted_review>`) antes de anclar un `audit_hash` SHA-256 de 32 bytes on-chain (`update_attendee_tier` / `evaluate_reputation_tier`). | AI Review Auditor + Soroban |

---

## 6. Arquitectura Completa del Sistema

```mermaid
flowchart TD
    subgraph Client["Frontend · React 18 + Vite 6 + Tailwind CSS"]
        direction LR
        OC["Panel de<br/>Organizador"]
        AP["Pase de<br/>Asistente"]
        VL["Historial del<br/>Evento"]
        TSB["Opciones técnicas<br/>RPC + Freighter"]
    end

    subgraph OffChain["Servicios Off-Chain y Persistencia"]
        direction LR
        AI["AI Review Auditor<br/>Node 22 · Zod · SHA-256"]
        SB["Supabase PostgreSQL<br/>Políticas RLS"]
        AI -->|"Auditoría sanitizada"| SB
    end

    subgraph Soroban["Stellar Soroban Testnet"]
        direction LR
        MG["MeritGateContract<br/>Rust · 21 funciones"]
        SAC["SAC XLM Nativo<br/>Comisiones"]
        TR["Tesorería del<br/>Protocolo"]
        MG -->|"Transferencia SAC"| SAC --> TR
    end

    TSB -->|"Lectura RPC (0 claves)"| MG
    OC -->|"TXs firmadas (Freighter)"| MG
    OC -->|"Reseña post-evento"| AI
    AI -->|"audit_hash + nivel"| MG
    MG -.->|"Eventos on-chain"| SB
    SB -.->|"Pases e historial"| Client
```

---

## 7. Recorrido End-to-End en Testnet (Verificación en 3 Minutos)

Revisores y desarrolladores pueden verificar MeritGate en vivo sobre Stellar Testnet en menos de tres minutos usando la aplicación en producción (`https://frontend-roan-one-69.vercel.app`):

### Paso 1: Selector de Rol y Cajón Técnico (Sin Billetera Requerida)
1. Abrí `https://frontend-roan-one-69.vercel.app`. Al cargar, MeritGate muestra la pantalla inicial limpia y agnóstica del evento (**`Bienvenido a MeritGate.`**) con estrictamente dos opciones (**`Soy organizador`** vs. **`Soy asistente`**) más **`Privacidad y Términos`** en el encabezado.
2. Elegí **`Soy organizador`** (o **`Soy asistente`**) para ingresar al panel correspondiente; podés usar **`Cambiar rol (MVP)`** en el encabezado en cualquier momento para cambiar de vista.
3. Desplegá **`Opciones técnicas`** en el pie de página para inspeccionar lecturas en vivo contra Soroban Testnet RPC (`get_config`, `get_organizer`, `get_event`, `get_attendee`, `check_eligibility` en `https://soroban-testnet.stellar.org`), confirmar que **`Testnet RPC en vivo`** está activo en **`v1.20`** (`CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK`, **`Evento #3001`**) o abrir **`Contrato y RPC`** para alternar presets (`v1.20` → `v1.10`) o direcciones personalizadas `C...`/`G...`.

### Paso 2: Conectar Freighter en `TESTNET` y Enviar un Pago en Vivo (`SHIP-S97KF8`)
1. Dentro de **`Opciones técnicas`**, hacé clic en **`Conectar billetera`** (o directamente en **`Pagar Testnet`**) y aprobá la conexión en **Freighter** (`@stellar/freighter-api`). Si Freighter está en `PUBLIC`/`MAINNET`, usá **`Cambiar a Testnet`** + **`Re-verificar`** luego de cambiar la red en Freighter a `Testnet`.
2. Verificá tu dirección abreviada `G...` y tu **saldo XLM en Testnet** consultado a Horizon (`https://horizon-testnet.stellar.org/accounts/<G...>` — las cuentas `404` sin fondear muestran `0.00 XLM · Sin fondos Testnet` con enlace directo a Friendbot).
3. En **`Pagar Testnet`** (`TestnetPaymentModal.tsx`), confirmá el destino (`Usar Tesorería` / `Enviarme a mí`), el monto y el memo de texto plano por defecto **`SHIP-S97KF8`**, hacé clic en **`Firmar y Enviar Pago Testnet`**, firmá en Freighter y copiá o abrí el `txHash` confirmado junto al enlace **`https://stellar.expert/explorer/testnet/tx/<txHash>`**.

### Paso 3: Recorrer los Paneles de Organizador y Asistente
1. **Panel de Organizador (`Soy organizador`):** Explorá el diseño en 2 niveles (Hero + tarjeta en vivo `Meridian Builders · BA` con invitados de demostración pseudonimizados + 3 módulos operativos: `Cupo de eventos`, selector en línea `Regla de acceso activa` y `Evaluación post-evento`), abrí **`Abrir control de ingreso`** (búsqueda, filtros rápidos, cambio entre `Marcar asistencia` y `Evaluar invitado`, y botón inferior `← Volver al Inicio`) y **`Evaluar participación`**, además de **`Historial del Evento`**.
2. **Pase de Asistente (`Soy asistente`):** Revisá el pase personal estrictamente confidencial (`PASE PERSONAL` con líneas doradas estilo Meridian, 3 tarjetas resumen, `Próximos Encuentros` y `Mi Historial de Asistencia`) sin exposición de evaluaciones de otros asistentes.
3. **Privacidad y Términos:** Abrí **`Privacidad`** (encabezado) o **`Privacidad y Términos`** (pie de página) para revisar los principios de minimización de datos, pseudonimización, límites de acceso y consentimiento previo.

---

## 8. Especificación del Contrato Inteligente Soroban (`contracts/merit_gate`)

- **SDK y Toolchain:** `soroban-sdk = "25.0.1"`, `#![no_std]`, Rust Edition 2021, compilado a `wasm32v1-none` con `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `overflow-checks = true`, `strip = "symbols"` y `panic = "abort"`.
- **Último Artefacto Compilado (`v1.20`):** `29,555 bytes` WASM optimizado (`0c6007601d0dd6a14ba0348e411ec7c85f8d99cd3db3a933445a20839b7cd531`), **21 funciones exportadas**, **0 advertencias de Clippy**, **14/14 pruebas unitarias aprobadas**.
- **Inicialización Atómica:** Utiliza `__constructor(admin, auditor, treasury, fee_token, fee_per_checkin)` de Soroban Protocol 22+ para evitar front-running entre despliegue e inicialización.

### 8.1 Esquema de Almacenamiento (`DataKey`)

| Clave (`DataKey`) | Capa de Almacenamiento | Tipo de Valor | Propósito |
| :--- | :--- | :--- | :--- |
| `DataKey::Config` | `Instance` | `ContractConfig` | `admin`, `auditor`, `treasury`, dirección SAC de `fee_token` y `fee_per_checkin` del protocolo. |
| `DataKey::Organizer(Address)` | `Persistent` | `OrganizerProfile` | `approved`, `early_adopter`, `free_events_granted` (`5` o `3`), `free_events_remaining`, `events_created`. |
| `DataKey::Event(u64)` | `Persistent` | `EventRecord` | `organizer`, `min_tier`, `is_free_event`, `fee_per_checkin` fijado, `validated_checkins`, `excluded_attempts`, `settled_validation_units`, `total_fees_collected`, `created_at`, `closed`, `closed_at`. |
| `DataKey::Attendee(Address)` | `Persistent` | `AttendeeRecord` | `tier`, `trust_score` (`0..=100`), `last_audit_hash: BytesN<32>`, `validated_checkins`, `excluded_attempts`, `updated_at`. |
| `DataKey::CheckIn(u64, Address)` | `Persistent` | `CheckInReceipt` | Comprobante inmutable que evita check-ins duplicados y acredita la liquidación de la comisión. |
| `DataKey::FeeSettlement(u64, u64)` | `Persistent` | `FeeSettlementReceipt` | Registro de idempotencia indexado por `(event_id, settlement_id)` que impide liquidaciones por lote duplicadas. |
| `DataKey::ReputationEval(Address)` | `Persistent` | `ReputationEvaluationReceipt` | Último registro de auditoría de evaluación determinística de reputación para un asistente. |
| `DataKey::EventCoOrganizer(u64, Address)` | `Persistent` | `CoOrganizerAssignmentReceipt` | Registro de asignación de co-organizador delegado por `(event_id, co_organizer)` con hash de auditoría y marca de tiempo. |

### 8.2 Matriz de Autorización y Control de Acceso (Las 21 Funciones Exportadas)

| Función | Firmante Requerido (`require_auth`) | Transiciones de Estado y Guardas |
| :--- | :--- | :--- |
| `__constructor` | Desplegador (atómico) | Valida `fee_per_checkin >= 0`; persiste `ContractConfig`. |
| `approve_organizer` | `config.admin` | Otorga `5` (early adopter) o `3` (estándar) eventos gratuitos; emite `OrganizerApprovedEvent`. |
| `revoke_organizer` | `config.admin` | Establece `approved = false`; bloquea futuras creaciones de eventos y acreditaciones; emite `OrganizerRevokedEvent`. |
| `set_fee_per_checkin` | `config.admin` | Valida `new_fee >= 0`; aplica solo a futuros eventos con comisión activa (los eventos existentes mantienen su comisión fijada). |
| `set_auditor` | `config.admin` | Rota la dirección autorizada del auditor IA revocando inmediatamente al auditor anterior. |
| `create_event` | `organizer` | Requiere `approved == true`, `min_tier != Restricted`, `event_id` único; consume `1` evento gratuito si el cupo es `> 0`, de lo contrario exige `allow_fee_mode == true`. |
| `update_attendee_tier` | `caller` (`auditor` o `admin`) | Valida `trust_score <= 100`; persiste nivel y `BytesN<32>` `audit_hash`; emite `TierUpdatedEvent`. |
| `validate_checkin` | `organizer` | Requiere `approved`, `event.organizer == organizer`, `!event.closed`, sin check-in duplicado, asistente no `Restricted` y `tier >= min_tier`; transfiere comisión SAC si corresponde. |
| `record_exclusion_attempt` | `organizer` | Requiere `approved`, titularidad del evento, `!event.closed` e inelegibilidad real (`InvalidInput` si es elegible); incrementa `excluded_attempts`; escala automáticamente a `Tier::Restricted` (`trust_score <= 25`) al llegar a `>= 3` strikes. |
| `rehabilitate_attendee` | `caller` (`auditor` o `admin`) | Requiere `audit_hash` distinto de cero y `tier == Tier::Restricted` (`AttendeeNotRestricted` en caso contrario); restablece `Tier::New`, `trust_score = 50` y `excluded_attempts = 0`. |
| `close_event` | `organizer` | Requiere titularidad, `!event.closed`, `closing_hash` distinto de cero; marca `closed = true`, `closed_at`; congela check-ins, exclusiones y liquidaciones; devuelve `EventClosureReceipt`. |
| `settle_validation_fee` | `organizer` | Requiere `approved`, titularidad, `!event.closed`, `!event.is_free_event` (`NoPendingFees`), `validated_units > 0`, `(event_id, settlement_id)` único (`AlreadySettled`); usa `checked_mul` seguro contra overflow; transfiere tokens SAC a `treasury`. |
| `evaluate_reputation_tier` | `caller` (`auditor` o `admin`) | Requiere `review_score <= 100`, `audit_hash` distinto de cero y asistente no `Restricted`; calcula de forma determinística el nuevo puntaje y nivel desde el estado on-chain; persiste `ReputationEvaluationReceipt`. |
| `assign_event_co_organizer` | `caller` (`admin` o `event.organizer`) | Requiere evento abierto (`EventNotFound` / `EventAlreadyClosed`), `co_organizer != event.organizer`, `assignment_hash` distinto de cero (`InvalidInput`) y sin duplicados (`AlreadyAssigned`); persiste `CoOrganizerAssignmentReceipt` y emite `CoOrganizerAssignedEvent`. |
| `check_eligibility` | Solo lectura | Devuelve `false` si `event.closed` o si el asistente es `Restricted` / está debajo de `min_tier`; `true` en caso contrario. |
| `get_config`, `get_organizer`, `get_event`, `get_attendee`, `get_checkin`, `get_event_co_organizer` | Solo lectura | Consultas puras de estado persistente/instancia consumidas por el cliente Soroban RPC del frontend. |

### 8.3 Códigos de Error Canónicos (`MeritGateError`)

| Código | Variante | Condición de Disparo |
| :---: | :--- | :--- |
| `1` | `Unauthorized` | El llamador no tiene rol `admin`/`auditor` o intenta operar sobre el evento de otro organizador |
| `2` | `OrganizerNotApproved` | Un organizador no registrado o revocado invoca `create_event`, `validate_checkin`, `record_exclusion_attempt` o `settle_validation_fee` |
| `3` | `EventAlreadyExists` | Se envió un `event_id` duplicado a `create_event` |
| `4` | `EventNotFound` | Se consultó o intentó modificar un `event_id` inexistente |
| `5` | `FeeModeRequired` | El cupo gratuito se agotó (`0`) y `allow_fee_mode` es `false` |
| `6` | `AttendeeRestricted` | El asistente tiene estado `Tier::Restricted` durante `validate_checkin` o `evaluate_reputation_tier` |
| `7` | `TierBelowThreshold` | El nivel del asistente está estrictamente por debajo de `event.min_tier` |
| `8` | `AlreadyCheckedIn` | Intento duplicado de check-in para el par `(event_id, attendee)` |
| `9` | `InvalidInput` | Comisión negativa, `trust_score > 100`, `review_score > 100`, `min_tier == Restricted`, hash de 32 bytes en cero, `validated_units == 0`, auto-asignación como co-organizador o falsa exclusión de un asistente elegible |
| `10` | `AttendeeNotRestricted` | Se invocó `rehabilitate_attendee` sobre un asistente que no está en `Tier::Restricted` |
| `11` | `EventAlreadyClosed` | Intento de check-in, registro de exclusión, liquidación de comisión, asignación de co-organizador o cierre duplicado sobre un evento cerrado |
| `12` | `NoPendingFees` | Se invocó `settle_validation_fee` sobre un evento gratuito o con `fee_per_checkin <= 0` |
| `13` | `AlreadySettled` | Se envió un par `(event_id, settlement_id)` duplicado a `settle_validation_fee` |
| `14` | `AlreadyAssigned` | Se envió un par `(event_id, co_organizer)` duplicado a `assign_event_co_organizer` |

### 8.4 Eventos Tipados del Contrato (`#[contractevent]`)

Los 11 eventos de cambio de estado usan structs `#[contractevent]` de Soroban SDK v25 (cero advertencias de `events().publish` deprecado):
1. `OrganizerApprovedEvent { organizer, early_adopter, free_events_granted }`
2. `OrganizerRevokedEvent { organizer }`
3. `EventCreatedEvent { event_id, organizer, is_free_event, fee_per_checkin }`
4. `TierUpdatedEvent { attendee, new_tier, trust_score, audit_hash }`
5. `CheckInValidatedEvent { event_id, attendee, tier, fee_paid }`
6. `CheckInExcludedEvent { event_id, attendee, tier_at_attempt, total_excluded_attempts, escalated_to_restricted }`
7. `AttendeeRehabilitatedEvent { attendee, previous_excluded_attempts, new_tier, new_trust_score, audit_hash }`
8. `EventClosedEvent { event_id, organizer, validated_checkins, excluded_attempts, fees_collected, closing_hash }`
9. `ValidationFeeSettledEvent { event_id, settlement_id, organizer, treasury, validated_units, amount_paid }`
10. `ReputationTierEvaluatedEvent { attendee, previous_tier, new_tier, previous_score, new_score, validated_checkins, excluded_attempts, audit_hash }`
11. `CoOrganizerAssignedEvent { event_id, organizer, co_organizer, assigned_by, assignment_hash }`

### 8.5 Fórmula Determinística de Puntaje On-Chain (`evaluate_reputation_tier`)

```text
blended        = (previous_score + review_score) / 2
checkin_bonus  = min(validated_checkins * 3, 15)
strike_penalty = min(excluded_attempts * 15, 45)
new_score      = clamp(blended + checkin_bonus - strike_penalty, 5, 99)

if excluded_attempts >= 3 || new_score < 35                        -> Restricted
else if new_score >= 85 && validated_checkins >= 2 && strikes == 0 -> Gold
else if new_score >= 65 && validated_checkins >= 1                 -> Silver
else                                                               -> New
```

---

## 9. Arquitectura de Seguridad y Modelo de Amenazas

| Vector de Riesgo | Mitigación Implementada |
| :--- | :--- |
| **Custodia de Claves Privadas (OWASP A02/A05)** | No existen claves privadas, semillas secretas ni mnemónicos en el código fuente, almacenamiento del navegador ni Supabase. Las consultas RPC de solo lectura usan cuentas de simulación sin fondos (`Account(pubKey, '0')`); las escrituras se delegan a billeteras Stellar (Freighter / Stellar Wallets Kit). |
| **Exposición de Secretos en Frontend (OWASP A05)** | Las API keys de LLM y credenciales `service_role` de Supabase viven estrictamente del lado servidor (`services/ai-review-auditor/.env`) y nunca llevan prefijo `VITE_`. |
| **Secuestro Entre Organizadores** | `validate_checkin`, `record_exclusion_attempt`, `close_event`, `settle_validation_fee` y `assign_event_co_organizer` exigen `require_auth()` y titularidad estricta de `event.organizer` (o `admin` para la asignación delegada de co-organizadores). |
| **Abuso de Exclusiones Falsas** | `record_exclusion_attempt` verifica on-chain que el asistente sea realmente inelegible antes de incrementar strikes y rechaza intentos sobre asistentes elegibles con `InvalidInput`. |
| **Manipulación y Replay de Comisiones** | `event.fee_per_checkin` se fija al crear el evento; `settle_validation_fee` usa `checked_mul` y claves idempotentes `DataKey::FeeSettlement(event_id, settlement_id)` (`AlreadySettled`). |
| **Desbordamiento Aritmético (Overflow)** | El perfil release de Cargo fuerza `overflow-checks = true` y `panic = "abort"`. |
| **Prompt Injection y Sesgo en Reseñas (OWASP A03)** | `services/ai-review-auditor` valida entradas con Zod (`^G[A-Z2-7]{55}$`), limpia caracteres de control, detecta patrones de inyección (`ignore previous instructions`, `system prompt`), aísla el texto no confiable dentro de etiquetas `<untrusted_review>` y atenúa determinísticamente lenguaje emotivo o de afinidad. |
| **Control de Acceso Roto en BD (OWASP A01)** | Todas las tablas en `supabase/migrations/0001_meritgate_schema.sql` (`organizers`, `events`, `attendees`, `event_reviews`, `verification_ledger`) aplican políticas estrictas de Row-Level Security (RLS). |

---

## 10. Alcance Actual, Límites de Seguridad y Hoja de Ruta a Mainnet

### Límites entre Ejecución On-Chain y Off-Chain

| Capacidad | Aplicado Estrictamente On-Chain (Stellar Soroban) | Ejecutado Off-Chain (AI Review Auditor / Frontend / Supabase) |
| :--- | :--- | :--- |
| **Control de Acceso y Gating** | `require_auth()` en todas las mutaciones, aprobación/revocación manual de organizadores, contabilidad de cupo gratuito `5 → 3`, exclusión de `Restricted` y `min_tier`, escalamiento automático a 3 strikes y congelamiento `EventAlreadyClosed`. | Vistas previas de nivel en la UI, inspección de perfiles y validación de formularios antes de enviar a la billetera. |
| **Liquidación Financiera de Comisiones** | Fijación inmutable de `fee_per_checkin` al crear el evento, `checked_mul` seguro contra overflow, claves idempotentes `DataKey::FeeSettlement` y transferencia atómica SAC `token::Client::transfer` a `treasury`. | Visualización de saldo XLM en Horizon Testnet y vistas previas de comisiones (`0` claves privadas en el navegador). |
| **Auditoría IA e Integridad** | Fórmula determinística `evaluate_reputation_tier` y anclaje inmutable de `BytesN<32>` `audit_hash` (`update_attendee_tier`, `rehabilitate_attendee`, `evaluate_reputation_tier`). | Validación Zod, amortiguación de sesgo emotivo/afinidad, aislamiento `<untrusted_review>`, síntesis opcional con LLM y cálculo canónico SHA-256 `audit_hash` en `services/ai-review-auditor`. |
| **Consultas de Estado y Custodia** | Almacenamiento autoritativo persistente/instancia (`DataKey`) y emisión tipada de `#[contractevent]`. | Lecturas simuladas contra Soroban RPC (`Account(pubKey, '0')`), conexión Freighter sin custodia y almacenamiento off-chain de metadatos/reseñas en tablas Supabase con RLS. |

### Alcance Actual en Testnet
- **Protocolo Activo en Testnet (`v1.20`):** Las 21 funciones del contrato Soroban, 14 pruebas unitarias/de seguridad y 7 despliegues históricos en Testnet (`v1.7` → `v1.20`) están desplegados y verificados usando el SAC nativo de XLM.
- **RPC en Vivo de Solo Lectura + UI Interactiva:** El frontend desplegado en Vercel lee estado real directamente desde Soroban Testnet RPC y Horizon, con respaldo determinístico de vista previa cuando se inspeccionan feeds históricos no indexados o sin conexión.
- **Registro de Co-Organizadores (`v1.20`):** `assign_event_co_organizer` y `get_event_co_organizer` anclan y verifican asignaciones delegadas on-chain con trazabilidad `assignment_hash` distinta de cero; las mutaciones operativas de check-in y cierre permanecen restringidas al `event.organizer` titular.

### Hitos de Ingeniería Requeridos Antes de Mainnet
1. **Indexador Productivo de Eventos Históricos:** Reemplazar los feeds de vista previa/snapshot RPC por un indexador dedicado de eventos Soroban (p. ej., Mercury / Galexie / worker RPC `getEvents`) que vuelque los 11 tipos de `#[contractevent]` en las tablas `verification_ledger` de Supabase protegidas por RLS, con paginación por cursor y seguridad ante reorganizaciones.
2. **Delegación Operativa Acotada y Revocación de Co-Organizadores:** Extender `validate_checkin` y `record_exclusion_attempt` con verificación opcional contra `DataKey::EventCoOrganizer(event_id, caller)`, más un entrypoint `revoke_event_co_organizer` para organizadores titulares y administradores.
3. **Flujos End-to-End de Mutaciones Firmadas con Billetera y Despliegue Server-Side del Auditor:** Conectar firma Freighter (`signTransaction` + Soroban `prepareTransaction` / `sendTransaction`) para acreditaciones/cierres y alojar `services/ai-review-auditor` detrás de endpoints HTTPS autenticados con rate limiting y custodia HSM/multisig de la clave auditora.
4. **Auditoría Externa de Contrato Inteligente y SAC:** Completar una auditoría independiente de terceros sobre el contrato Rust Soroban cubriendo políticas de TTL/extensión de archivo (`extend_ttl` en entradas `Instance` y `Persistent`), lista blanca de tokens SAC para comisiones (p. ej., USDC SAC en Mainnet), gobernanza multisig de admin/tesorería y controles de actualización del contrato (`update_current_contract_wasm`).

---

## 10.5 Capa Web3 / Soroban de Grado Productivo (Decisiones de Arquitectura)

Para llevar la integración Stellar/Soroban de MeritGate de un prototipo a una arquitectura lista para producción (manteniendo **cero custodia de claves privadas** y sin romper la experiencia en español), se diseñaron cinco pilares técnicos explícitos en `frontend/src/config/` y `frontend/src/lib/`:

### 1. Separación Estricta de Dominios y Configuración Centralizada (`frontend/src/config/stellarNetwork.ts`)

- **Por qué lo hicimos:** En proyectos Web3 que combinan un protocolo principal con desafíos o demos de hackathon (como **La Bóveda** de `5,555 XLM`), mezclar direcciones `C...`, endpoints RPC o lógica de reclamo dentro del modelo principal genera dos riesgos graves: (1) contaminación del estado de organizadores/asistentes con transacciones de demo, y (2) firmas accidentales entre **Testnet** y **Mainnet** cuando la configuración está repartida en múltiples archivos.
- **Cómo está implementado:**
  - `STELLAR_NETWORK_PROFILES` y `ACTIVE_STELLAR_NETWORK` centralizan `networkId` (`TESTNET` | `PUBLIC`), `networkPassphrase`, `rpcUrl`, `horizonUrl`, `stellarExpertBaseUrl` y el `nativeXlmSacId` oficial.
  - `CONTRACT_REGISTRY` separa explícitamente `meritgateCore` (`domain: 'meritgate_core'`, `isDemoOnly: false`) de `hackathonVaultDemo` (`domain: 'hackathon_vault_demo'`, `isDemoOnly: true`, `CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL`).
  - **Guardas pre-firma:** `assertContractDomain(contractId, expectedDomain)` impide invocar el contrato de La Bóveda desde flujos de check-in/credenciales (y viceversa), y `assertNetworkMatch(walletNetwork, walletPassphrase, expectedNetwork)` lanza `NetworkMismatchError` antes de construir o firmar cualquier XDR si la billetera está en una red distinta.

```mermaid
flowchart LR
    subgraph Registry["stellarNetwork.ts · Registro Tipado"]
        CORE["meritgateCore<br/>domain: meritgate_core<br/>CDQXXK...FSVK"]
        VAULT["hackathonVaultDemo<br/>domain: hackathon_vault_demo<br/>CAQLPG...4YLL"]
    end

    subgraph Guards["Barrera Pre-Firma"]
        GD["assertContractDomain()"]
        GN["assertNetworkMatch()<br/>TESTNET vs PUBLIC"]
    end

    subgraph Flows["Flujos Aislados"]
        CHK["Check-In y Auditoría IA<br/>meritGateAnchoring.ts"]
        CLM["Reclamo /boveda<br/>vaultClient.ts"]
    end

    CHK --> GD --> GN --> CORE
    CLM --> GD --> GN --> VAULT
```

### 2. Adaptador de Firma Sin Custodia Preparado para Pollar (`frontend/src/lib/signerAdapter.ts`)

- **Por qué lo hicimos:** Acoplar la construcción de transacciones Soroban directamente a una extensión concreta (`@stellar/freighter-api`) dificulta incorporar billeteras embebidas o cuentas inteligentes con passkeys para asistentes no técnicos. Al mismo tiempo, **ninguna clave privada, semilla ni mnemónico puede tocar el estado del frontend ni Supabase**.
- **Cómo está implementado:**
  - Se definió la interfaz `StellarSignerAdapter` (`providerId`, `custodyModel`, `isAvailable`, `restoreSession` estrictamente pasivo, `connect`, `getNetwork`, `signTransactionXdr`).
  - `FreighterSignerAdapter` encapsula `@stellar/freighter-api` (`non_custodial_extension`).
  - `PollarSignerAdapter` provee un adaptador tipado (`non_custodial_embedded`) listo para montar el SDK de **Pollar** vía `window.__POLLAR_STELLAR_SIGNER__` sin modificar los constructores de transacciones ni violar el límite de custodia cero.
  - **Contrato de seguridad obligatorio previo a producción (`PollarSignerAdapter`):** el puente global `window.__POLLAR_STELLAR_SIGNER__` es únicamente un punto de integración para MVP/Testnet. Antes de habilitarse en producción, el adaptador debe exigir: (1) validación estricta de origen/dominio (`window.location.origin` permitido y canal autenticado del SDK oficial de Pollar, evitando suplantación por scripts/extensiones en el navegador), y (2) rechazo automático de cualquier firma en red `PUBLIC` (Mainnet) si no existe una sesión criptográficamente verificada.

### 3. Ciclo de Vida Tipado de Transacciones, Mapeo de Errores y Reintentos Acotados (`frontend/src/lib/txLifecycle.ts`)

- **Por qué lo hicimos:** Un simple estado booleano `submitting` deja ciego al usuario (no distingue si debe abrir Freighter para firmar o si el nodo RPC está confirmando el ledger). Además, los endpoints públicos de Soroban RPC y Horizon sufren errores transitorios (`429`, `502`, `503`, `504`, cortes de red) que no deberían romper una lectura de estado, mientras que los rechazos del usuario o errores de contrato **jamás** deben reintentarse automáticamente.
- **Cómo está implementado:**
  - **Estados tipados (`TxLifecycleStatus`):** `idle`, `checking-network`, `awaiting-signature`, `submitting`, `confirmed`, `failed`, integrados en [`TestnetPaymentModal.tsx`](./frontend/src/components/TestnetPaymentModal.tsx) y [`VaultScreen.tsx`](./frontend/src/components/VaultScreen.tsx) con etiquetas claras en español (`TX_LIFECYCLE_LABELS`).
  - **Mapeo accionable (`mapStellarError`):** Traduce errores crudos de Freighter, Soroban y Horizon a `StellarTxError` con códigos tipados (`NETWORK_MISMATCH`, `USER_REJECTED`, `ACCOUNT_UNFUNDED`, `SIMULATION_REJECTED`, `RPC_TIMEOUT`, `CONTRACT_ERROR`) y pasos concretos de recuperación.
  - **Resiliencia en lecturas (`withRetryBackoff`):** Backoff exponencial acotado (`maxAttempts <= 3`, jitter aleatorio) aplicado a simulaciones Soroban RPC (`sorobanClient.ts`, `vaultClient.ts`) y consultas de saldo/cuenta en Horizon (`stellarWallet.ts`).

```mermaid
stateDiagram-v2
    state "checking-network" as checking_network
    state "awaiting-signature" as awaiting_signature
    [*] --> idle
    idle --> checking_network : Iniciar pago / reclamo / anclaje
    checking_network --> failed : NetworkMismatchError o cuenta inválida
    checking_network --> awaiting_signature : Red validada + XDR preparado
    awaiting_signature --> failed : Usuario cancela en Freighter/Pollar
    awaiting_signature --> submitting : XDR firmado recibido
    submitting --> confirmed : Ledger confirmado (txHash + Stellar Expert)
    submitting --> failed : Simulación / red rechazada o timeout
    confirmed --> [*]
    failed --> idle : Reintentar
```

### 4. Anclaje Determinístico On-Chain y Reconciliación No Destructiva (`meritGateAnchoring.ts` + `ledgerReconciliation.ts`)

- **Por qué lo hicimos:**
  1. Cada decisión de check-in y cada evaluación post-evento con IA necesitan un comprobante determinístico auditable (`SHA-256`) alineado con la ABI real de `contracts/merit_gate` (`Tier` serializado como `u32` y `audit_hash` como `BytesN<32>`), mostrando enlaces directos a **Stellar Expert** cuando la transacción se firma en Testnet y manteniendo el memo en texto plano (`SHIP-S97KF8`) visible en `TestnetPaymentModal.tsx`.
  2. Al sincronizar el frontend contra el estado confirmado de Soroban Testnet, sobrescribir ciegamente la memoria local destruiría los borradores de eventos creados por el organizador en la sesión actual (`createdInSession === true`) o check-ins recientes aún no indexados.
- **Cómo está implementado:**
  - [`meritGateAnchoring.ts`](./frontend/src/lib/meritGateAnchoring.ts) expone `anchorCheckInOnChain` y `anchorPostEventAuditOnChain` bajo el dominio estricto `meritgate_core`, generando hashes canónicos SHA-256 y devolviendo `explorerUrl` hacia Stellar Expert (renderizado en [`VerificationLedger.tsx`](./frontend/src/components/VerificationLedger.tsx)).
  - [`ledgerReconciliation.ts`](./frontend/src/lib/ledgerReconciliation.ts) implementa `reconcileEventsWithOnChain`, `reconcileAttendeesWithOnChain` y `buildReconciliationReport`: adopta datos confirmados on-chain (tier, puntaje, `lastAuditHash`, `Math.max` de check-ins) **sin sobrescribir jamás borradores locales del usuario**.
  - **Condición de borde al migrar a persistencia real:** preservar borradores con `createdInSession === true` evita pérdida de trabajo en el MVP, pero al conectar persistencia real (Supabase + indexador) o recargar tras mutaciones on-chain, los borradores locales deben transicionar a un estado explícito `pending_anchor` y expirar o limpiarse automáticamente una vez confirmado su `txHash` on-chain, evitando divergencia permanente frente al estado canónico del ledger.

```mermaid
sequenceDiagram
    actor Org as Organizador
    participant UI as Frontend MeritGate
    participant Guard as stellarNetwork.ts + txLifecycle.ts
    participant Signer as SignerAdapter (Freighter / Pollar)
    participant RPC as Soroban Testnet RPC
    participant Rec as ledgerReconciliation.ts

    Org->>UI: Valida Check-In o Evaluación Post-Evento
    UI->>Guard: assertContractDomain("meritgate_core") + SHA-256 canónico
    alt Billetera Testnet conectada (modo firmado)
        Guard->>Guard: assertNetworkMatch(TESTNET)
        Guard->>RPC: prepareTransaction(validate_checkin / update_attendee_tier)
        UI->>Signer: signTransactionXdr (0 custodia)
        Signer-->>UI: XDR firmado
        UI->>RPC: sendTransaction + polling confirmación
        RPC-->>UI: txHash + ledger + enlace Stellar Expert
    else Modo demostración / sin billetera
        Guard-->>UI: Comprobante determinístico SHA-256 (preview)
    end
    RPC-->>Rec: Snapshot on-chain confirmado (con withRetryBackoff)
    Rec->>UI: Reconcilia asistentes/eventos preservando borradores locales
```

### 5. Contrato Independiente La Bóveda (`contracts/vault` + ruta `/boveda`)

- **Arquitectura del contrato (`merit_gate_vault`):** Implementado en [`contracts/vault/src/lib.rs`](./contracts/vault/src/lib.rs) con `soroban-sdk = "25.0.1"`, patrón **Checks-Effects-Interactions** (marca `claimed = true` y `claimed_by` antes de ejecutar `token::Client::transfer` sobre el SAC XLM nativo), verificación exacta del código `"Ship It"`, `claimant.require_auth()`, helpers de lectura (`get_status`, `get_amount`, `is_claimed`), **6/6 pruebas unitarias aprobadas** y WASM optimizado de **`4,980 bytes`**.
- **Acceso público sin romper el MVP:** Disponible en [`/boveda`](https://frontend-roan-one-69.vercel.app/boveda) ([`VaultScreen.tsx`](./frontend/src/components/VaultScreen.tsx)) manteniendo aislado el acceso autenticado por rol y sin contaminar el historial ni el estado de eventos de MeritGate.

---

## 10.6 Capa de Seguridad Supabase, RBAC Fail-Closed, QR Anti-Replay e Inscripciones (`event_rsvps`)

A partir de las auditorías de seguridad ([`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md)) y las pruebas de usuario reales (Issue #1 / PR #2 y PR #3), MeritGate evolucionó de un selector MVP local a una arquitectura **fail-closed con autenticación real en Supabase Auth**, control de acceso por rol resuelto en servidor, protección anti-replay para QR en puerta, registro auditable de consentimiento/baja y gestión completa de inscripciones de asistentes.

### 1. Evolución Incremental de Migraciones SQL (`supabase/migrations/0001` → `0005`)

| Migración | Alcance Técnico | Guardas de Seguridad Aplicadas |
| :--- | :--- | :--- |
| **[`0001_meritgate_schema.sql`](./supabase/migrations/0001_meritgate_schema.sql)** | Esquema base (`organizers`, `events`, `attendees`, `event_reviews`, `verification_ledger`) y enum `reputation_tier`. | RLS habilitado en todas las tablas; cero claves privadas en PostgreSQL. |
| **[`0002_security_rbac_rls_consent.sql`](./supabase/migrations/0002_security_rbac_rls_consent.sql)** | Tablas `user_roles` (`attendee`, `organizer`, `admin`), `event_rsvps`, `door_checkins` y `user_consents`; columnas `owner_id`, `venue`, `neighborhood`, `max_capacity`, `status`, `sync_status` en `events`. | `events` aislados por `owner_id = auth.uid()` para escrituras; `attendees` restringido a lectura propia (`auth.uid() = auth_user_id`) evitando filtración de puntajes de terceros. |
| **[`0003_atomic_checkin_and_deletion_audit.sql`](./supabase/migrations/0003_atomic_checkin_and_deletion_audit.sql)** | RPC atómico `consume_door_checkin_nonce` (`FOR UPDATE` + `UNIQUE(nonce_hash)` + TTL en servidor) y tabla/RPC `user_deletion_requests` + `request_user_data_deletion`. | `SET search_path = public, pg_temp` en todas las funciones; `REVOKE EXECUTE FROM anon`; revocación de escrituras de cliente sobre `user_roles` para impedir auto-escalada de privilegios; tickets auditables de baja. |
| **[`0004_attendee_rsvp_selection.sql`](./supabase/migrations/0004_attendee_rsvp_selection.sql)** | `GRANT`s explícitos de mínimo privilegio para `authenticated` en `events`, `attendees` y `event_rsvps`; RPC atómico `confirm_event_rsvp` con control de cupo `max_capacity`. | Políticas RLS separadas `SELECT` / `INSERT` / `UPDATE` estrictamente por `attendee_user_id = auth.uid()` y validación de evento `published`. |
| **[`0005_event_rsvp_statuses.sql`](./supabase/migrations/0005_event_rsvp_statuses.sql)** | Expande el `CHECK` de `event_rsvps.status` a `('confirmed', 'pending', 'rejected', 'cancelled')` para el dashboard **Mis Inscripciones**. | Impide que un asistente sobrescriba o auto-apruebe una inscripción en estado `rejected` (tanto por política RLS `UPDATE` como en `confirm_event_rsvp`); habilita `UPDATE` de estados únicamente al organizador dueño (`events.owner_id = auth.uid()`). |

> **Orden obligatorio de despliegue en producción:** aplicar `0001` → `0005` en orden secuencial en Supabase SQL Editor antes de probar o promover cambios del frontend que consuman nuevos estados o RPCs. Validado en `meritgate-prod` con **5/5 pruebas negativas `anon` bloqueadas**.

### 2. Autenticación Real y Enrutamiento Fail-Closed por Rol (`useAuthSession.ts` + `supabaseAuth.ts`)

```mermaid
flowchart TD
    U["Usuario abre MeritGate"] --> GATE["RoleEntryGate.tsx<br/>Contraseña o Enlace Mágico"]
    GATE -->|"POST /auth/v1/token o /otp"| AUTH["Supabase Auth<br/>Emite JWT de sesión"]
    AUTH -->|"GET /rest/v1/user_roles<br/>RLS: user_id = auth.uid()"| ROLE{"Rol resuelto<br/>en servidor"}
    ROLE -->|"organizer / admin"| ORG["Panel de Organizador<br/>OrganizerConsole + VerificationLedger"]
    ROLE -->|"attendee (default seguro)"| ATT["Vista Asistente (confidencial)<br/>AttendeePass + Mis Inscripciones + Explorer"]
    ROLE -->|"Sin sesión / error"| FAIL["Fail-Closed<br/>Permanece en RoleEntryGate"]
```

- **Sin selector manual en producción:** el cambio de rol local solo existe cuando se cumplen simultáneamente `import.meta.env.DEV` y `VITE_ENABLE_DEV_ROLE_SWITCH === 'true'`. En producción, cualquier mutación de organizador ejecuta además `assertAuthorizedRole(session, ['organizer', 'admin'])` antes de tocar Supabase o Soroban.

### 3. Ciclo de Vida de Inscripciones (`Mis Inscripciones` + `Próximos Encuentros`)

```mermaid
stateDiagram-v2
    [*] --> SinInscripcion : Evento publicado
    SinInscripcion --> Restringido : tier < event.min_tier o Restricted
    SinInscripcion --> Adentro : Click "Inscribirme"<br/>confirm_event_rsvp() -> status='confirmed'
    Adentro --> Pendiente : Organizador marca 'pending'
    Pendiente --> Adentro : Organizador aprueba 'confirmed'
    Pendiente --> Rechazado : Organizador rechaza 'rejected'
    Adentro --> Rechazado : Organizador rechaza 'rejected'
    Adentro --> Cancelado : Asistente cancela ('cancelled')
    Cancelado --> Adentro : Re-inscripción permitida
    Rechazado --> [*] : Bloqueado por RLS y RPC<br/>(no auto-aprobable)
```

- **Dashboard `Mis Inscripciones` ([`AttendeeRsvpDashboard.tsx`](./frontend/src/components/AttendeeRsvpDashboard.tsx)):** consulta `fetchMyRsvpsFromSupabase` (`event_rsvps` + snapshot `events(title,starts_at,location,venue)` bajo RLS), muestra contadores en vivo para **Adentro** (verde `#2f7d4f`), **Pendiente** (ámbar `#92400e`) y **Rechazado** (rojo `#8a2222`), lista cada evento con título, fecha/hora, sede y badge semántico, e incluye estado vacío claro y manejo visible de errores de sincronización.
- **Columna `Próximos Encuentros` ([`AttendeePass.tsx`](./frontend/src/components/AttendeePass.tsx)):**
  1. Si el asistente ya tiene inscripción activa (`confirmed`, `pending` o `rejected`), muestra el badge real (`Adentro`, `Pendiente` o `Rechazado`).
  2. Si no está inscripto y cumple `event.minTier`, habilita el botón interactivo **`Inscribirme`** (estado `Inscribiendo...`, actualización inmediata y alerta inline si Supabase devuelve error de cupo/red).
  3. Si no cumple el nivel requerido, muestra **`Restringido`** deshabilitado indicando el nivel mínimo (`Requiere nivel ...+`).

### 4. QR Anti-Replay en Puerta y Gestión de Consentimiento/Baja

```mermaid
sequenceDiagram
    actor Att as Asistente
    participant QR as AttendeeQrModal + passQr.ts
    participant Scan as OrganizerQrScannerModal
    participant RPC as Supabase RPC<br/>consume_door_checkin_nonce
    participant Cons as PrivacyTermsModal + useUserConsent

    Att->>QR: Genera QR personal efímero (TTL + nonce único)
    QR-->>Scan: Escaneo en puerta (jsQR)
    Scan->>RPC: consume_door_checkin_nonce(event_id, attendee, nonce, expires_at)
    RPC-->>Scan: Lock FOR UPDATE + UNIQUE(nonce_hash) -> Validado o Rechazado (replay/expirado)
    Att->>Cons: Otorgar / revocar consentimiento (user_consents) o solicitar baja
    Cons->>RPC: request_user_data_deletion() -> Ticket auditable de eliminación
```

---

## 11. Arquitectura Frontend, Sistema Visual Unificado y Optimización de Bundle (`frontend/`)

- **Sistema Visual Editorial Unificado (`1120px`, Portada Estilo LinkedIn e Identidad de Marca):**
  - **Tokens Canónicos ([`tailwind.config.js`](./frontend/tailwind.config.js), [`index.css`](./frontend/src/index.css)):** Fondo marfil cálido (`#f5f3ec`), banda secundaria (`#efece3`), superficies/tarjetas (`#fdfcf8`), bordes finos (`#e4dfcf`), tinta principal (`#111827`), tinta secundaria (`#4b5563`), dorado de marca (`#c9a227`, oscuro `#9a7b12`, suave `#f8f0d4`) y verde de privacidad (`#2f7d4f`). La portada soporta además modo oscuro opcional vía `prefers-color-scheme: dark` (`#0e131d`, `#182131`, `#f3efe3`, mismo dorado).
  - **Tipografía, Foco y Accesibilidad:** **Inter** (`400/500/600/700/800`, `h1` en peso `800` con tracking `-0.035em`), **Instrument Serif** en cursiva dorada subrayada (`2px`, offset `6px`) para los acentos de marca/titulares, **JetBrains Mono** (`tabular-nums`) para etiquetas pequeñas y métricas técnicas, foco visible global de `2px` dorado (`offset 2px`) y respeto estricto de `prefers-reduced-motion: reduce`.
  - **Identidad de Marca ([`MeritGateBrand.tsx`](./frontend/src/components/MeritGateBrand.tsx), [`meritgate-logo.jpg`](./frontend/public/meritgate-logo.jpg), [`favicon.svg`](./frontend/public/favicon.svg)):** Logo oficial con arco y estrella dorada integrado como SVG inline en el header sticky de `64px` compartido por el contenedor único `.mg-shell-container` (`max-width: 1120px`, `padding: 0 24px`) en toda la app.
  - **Vistas Aisladas por Rol:**
    1. **Portada de Acceso (`RoleEntryGate.tsx`):** Layout de dos columnas estilo LinkedIn (titular + formulario sin tarjeta `max-width: 400px` con tabs `role="tablist"` `Contraseña` / `Enlace mágico` y validación inline `role="status"` a la izquierda; ilustración SVG inline `520×520` `aria-hidden="true"` con portal, estrella dorada y tarjeta `PASE DE ASISTENTE` inclinada `-4°` a la derecha), banda inferior informativa en `#efece3` (`Dos espacios, un solo acceso` + `Cómo se evalúa` con chips de criterios y niveles + bloque de privacidad ancho completo) y colapso responsive bajo `860px`.
    2. **Vista Asistente (`AttendeePass.tsx`, `AttendeeRsvpDashboard.tsx`, `AttendeeEventExplorer.tsx`, `AttendeeQrModal.tsx`):** Vista estrictamente confidencial con tarjeta dorada `PASE PERSONAL`, generador QR con TTL/nonce, dashboard **Mis Inscripciones** (`Adentro` / `Pendiente` / `Rechazado`), **Próximos Encuentros** interactivos (`Inscribirme` / badge real / `Restringido`), **Explorador de Eventos** con filtros rápidos y bloque visible de privacidad/consentimiento.
    3. **Panel de Organizador (`OrganizerConsole.tsx`, `OrganizerEventCreator.tsx`, `OrganizerQrScannerModal.tsx`, `VerificationLedger.tsx`):** Consola en 2 niveles (Hero + tarjeta en vivo `Meridian Builders · BA` + 3 módulos operativos), creación de eventos persistidos en Supabase, escáner QR en puerta (`jsQR`), evaluación post-evento auditada con IA e **Historial de Actividad** filtrable con reconciliación on-chain.
    4. **Privacidad y Consentimiento (`PrivacyTermsModal.tsx` + `useUserConsent.ts`) y Centro de Ayuda (`HelpSupportModal.tsx`):** Resumen en lenguaje claro (qué datos se usan, bajo qué criterio objetivo se evalúa y cómo gestionar el consentimiento/baja auditada en `user_consents`), más soporte directo (`pablosebastian.gomez@bue.edu.ar`).
- **Cajón Técnico de Divulgación Progresiva (`Opciones técnicas` en `App.tsx` + `TestnetStatusBar.tsx`):**
  - Mantiene todos los controles técnicos (`Testnet RPC en vivo`, versión `v1.20` por defecto, inspector `Contrato y RPC`, `Sincronizar`, `Conectar billetera` y `Pagar Testnet`) colapsados por defecto en el pie de página (`#efece3`) para ofrecer una experiencia limpia a usuarios no técnicos y acceso completo en un clic para revisores.
- **Conexión de Billetera Stellar (Freighter) y Pago en Vivo en Testnet (`stellarWallet.ts`, `useStellarWallet.ts`, `TestnetPaymentModal.tsx`):**
  - Integra `@stellar/freighter-api` (`v6.0.1`) con restauración estrictamente pasiva al montar, avisos de rechazo acotados (`errorScope`), saldo XLM en Horizon Testnet (`0.00 XLM · Sin fondos Testnet` + enlace a Friendbot), detección robusta `isTestnetNetwork` y pago en app con `Memo.text('SHIP-S97KF8')` en texto plano, `txHash` copiable y enlace directo a **`https://stellar.expert/explorer/testnet/tx/<txHash>`**.
- **División de Código con Vite (`frontend/vite.config.ts`):**
  - `manualChunks` separa `@stellar/stellar-sdk` + `@stellar/freighter-api`, `@stellar/stellar-base`, `qr-vendor` (`qrcode` + `jsqr`), `react-vendor` e `icons-vendor` en chunks cacheables dedicados, manteniendo el bundle principal en **`272.02 kB`** (`64.91 kB` gzip) con **0 advertencias de compilación**.

---

## 12. Stack Tecnológico y Topología del Repositorio

| Capa | Tecnologías | Ruta |
| :--- | :--- | :--- |
| **Contrato Inteligente** | Rust (`no_std`), `soroban-sdk 25.0.1`, `wasm32v1-none` | `contracts/merit_gate/` |
| **Frontend** | React 18, TypeScript 5.7 (estricto), Vite 6, Tailwind CSS 3, `@stellar/stellar-sdk`, `@stellar/freighter-api`, Lucide | `frontend/` |
| **Manifiesto de Despliegues** | Manifiesto JSON versionado que define Contract ID y Event ID por defecto | `frontend/src/config/testnetDeployments.json` |
| **Auditor de Reseñas IA** | Node.js 22, TypeScript (`NodeNext`), Zod 3, `node:crypto` SHA-256, `node:test` | `services/ai-review-auditor/` |
| **Base de Datos** | PostgreSQL / 5 Migraciones Incrementales Supabase con RLS y RPCs atómicos | `supabase/migrations/0001` → `0005` |
| **Auditoría de Seguridad** | Modelo de amenazas, pruebas negativas `anon` (5/5) y matriz de mitigación | `SECURITY_AUDIT.md` |
| **CI / CD** | GitHub Actions (`ci.yml`) + Vercel (`frontend/vercel.json`) | `.github/workflows/ci.yml`, `frontend/vercel.json` |

---

## 13. Integración Continua y Suite de Verificación

### CI / GitHub Actions

- **Workflow:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (se ejecuta automáticamente en cada `push` y `pull_request` hacia `main`, además de `workflow_dispatch`).
- **Panel de Actions:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions`
- **Ejemplo de Ejecución Verde Verificada:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions/runs/49209821121`
- **Formato de URL de Ejecución:** `https://github.com/pablosebastiangomez-dev/MeritGate/actions/runs/<RUN_ID>`

Cada `push` y `pull_request` a `main` ejecuta **tres jobs de CI independientes** sobre `ubuntu-latest`:

1. **`soroban-contract`** (caché de Cargo vía `actions/cache@v4` para `~/.cargo/registry`, `~/.cargo/git` y `contracts/merit_gate/target`):
   - `cargo test --manifest-path contracts/merit_gate/Cargo.toml --lib --locked` — ejecuta las **14 pruebas unitarias y de seguridad de Soroban**:
     1. `test_manual_organizer_approval_early_adopter_vs_standard_quota`
     2. `test_event_creation_consumes_free_quota_then_requires_fee_mode`
     3. `test_tier_updates_with_audit_hash_and_checkin_gating`
     4. `test_fee_settlement_after_free_quota_exhaustion`
     5. `test_unauthorized_tier_update_and_unapproved_organizer_rejected`
     6. `test_revoked_organizer_and_cross_organizer_hijack_blocked`
     7. `test_input_validation_and_duplicate_event_id_rejected`
     8. `test_auditor_rotation_and_fee_update_isolation`
     9. `test_record_exclusion_attempt_and_three_strike_escalation`
     10. `test_rehabilitate_attendee_resets_strikes_and_restores_eligibility`
     11. `test_close_event_blocks_checkin_and_emits_receipt`
     12. `test_settle_validation_fee_post_quota_and_guards`
     13. `test_evaluate_reputation_tier_promotions_demotions_and_guards`
     14. `test_assign_event_co_organizer_and_guards`
   - `cargo clippy --manifest-path contracts/merit_gate/Cargo.toml --lib --tests -- -D warnings` — exige cero advertencias de compilador/linter (paridad 1:1 con verificación local).
   - `cargo build --manifest-path contracts/merit_gate/Cargo.toml --target wasm32v1-none --release` — verifica la compilación WASM de producción para Soroban.
2. **`ai-review-auditor`**:
   - `npm ci && npm test` (`tsc && node --test dist/evaluator.test.js`) — verifica compilación estricta de TypeScript, validación Zod de claves Stellar, `auditHashHex` SHA-256 determinístico de 64 caracteres, amortiguación de sesgo emotivo, detección de prompt-injection y topes de incidentes `Restricted` (**2/2 aprobadas**).
3. **`frontend-verification`**:
   - `npm ci && npm run lint && npm run build` (`tsc --noEmit`, `tsc -b && vite build`) — verifica cero errores de TypeScript y build dividido sin advertencias.

---

## 14. Historial Completo de Versiones (`v1.1` → `v1.20`)

MeritGate incrementa su versión menor (`1.x`) en cada hito funcional y de ingeniería:

- **`v1.1` — Aprobación Curada de Organizadores y Cupo Gratuito `5 → 3`:** Se implementó `__constructor` atómico en `MeritGateContract`, `approve_organizer` (`5` eventos gratis para early adopters, `3` para estándar), `revoke_organizer` y `create_event` con control de cupo.
- **`v1.2` — Niveles de Reputación, Gating en Check-In y Comisiones por Asistente Validado:** Se agregaron `Tier` (`Restricted`, `New`, `Silver`, `Gold`), `update_attendee_tier` con `BytesN<32>` `audit_hash` y `validate_checkin` con umbral mínimo, protección contra duplicados y liquidación SAC.
- **`v1.3` — Servicio AI Review Auditor y Guardrails Anti-Sesgo:** Se creó el servicio TypeScript del lado servidor (`services/ai-review-auditor`) con validación Zod, amortiguación de sesgo emotivo/afinidad, aislamiento `<untrusted_review>` contra prompt-injection, hashing SHA-256 determinístico, API HTTP y pruebas unitarias.
- **`v1.4` — Frontend Editorial de Precisión y Esquema Supabase con RLS:** Se construyó la interfaz responsiva en 3 vistas (`Panel de Organizador`, `Pase de Asistente`, `Historial del Evento`) y el esquema PostgreSQL (`0001_meritgate_schema.sql`) con políticas RLS estrictas.
- **`v1.5` — Despliegue Automatizado en GitHub Pages:** Se agregó `.github/workflows/deploy-pages.yml` y `base` condicional en Vite.
- **`v1.6` — Endurecimiento de Auditoría, Eventos Tipados y CI Multi-Stack:** Se migraron los eventos del contrato a `#[contractevent]` (cero advertencias), se ampliaron las pruebas de seguridad a 8 y se incorporó `.github/workflows/ci.yml`.
- **`v1.7` — Primer Despliegue en Vivo en Stellar Testnet y Verificación On-Chain:** Se compiló el WASM optimizado (`15,679 bytes`), se desplegó `CD25...NFTZ` en Testnet y se ejecutó una transacción real `approve_organizer`.
- **`v1.8` — Despliegue Productivo del Frontend en Vercel:** Se agregó `frontend/vercel.json` y se desplegó en producción (`https://frontend-roan-one-69.vercel.app`).
- **`v1.9` — Limpieza de UI de Organizador y Centro de Ayuda Integrado:** Se refinó la insignia de estado de organizador y se incorporó `HelpSupportModal.tsx` con resolución rápida de problemas y correo directo (`pablosebastian.gomez@bue.edu.ar`).
- **`v1.10` — Nueva Función On-Chain `record_exclusion_attempt` y Escalamiento a 3 Strikes:** Se agregó `record_exclusion_attempt` con protección ante exclusiones falsas, conteo de strikes, escalamiento automático a `Tier::Restricted` (`trust_score <= 25`), prueba unitaria (9/9) y TX en vivo en Testnet.
- **`v1.11` — Nueva Función On-Chain `rehabilitate_attendee` (Testnet Multi-Actor):** Se agregó rehabilitación por auditor/admin (`Restricted → New`, `trust_score = 50`, `excluded_attempts = 0`, `audit_hash` no nulo), prueba unitaria (10/10) y TX multi-actor en Testnet.
- **`v1.12` — Nueva Función On-Chain `close_event` y Congelamiento de Ciclo de Vida:** Se agregó `close_event` con `closing_hash` no nulo, guardas `EventAlreadyClosed`, `EventClosureReceipt`, prueba unitaria (11/11) y TX multi-actor en Testnet.
- **`v1.13` — Integración de Lectura en Vivo contra Soroban Testnet RPC:** Se agregaron el cliente de simulación `@stellar/stellar-sdk` (`sorobanClient.ts`), `useSorobanState` y `TestnetStatusBar` con indicadores de `Testnet RPC en vivo` vs. vista previa.
- **`v1.14` — Nueva Función On-Chain `settle_validation_fee` (Transferencia SAC XLM en Vivo):** Se agregó liquidación por lotes post-cupo gratuito vía SAC XLM nativo (`NoPendingFees`, `AlreadySettled`, `checked_mul`), prueba unitaria (12/12) y transferencia real de `0.10 XLM` en Testnet.
- **`v1.15` — Nueva Función On-Chain `evaluate_reputation_tier` (Ascenso/Descenso Determinístico):** Se agregó evaluación determinística on-chain del puntaje de confianza y nivel a partir de check-ins/strikes almacenados y reseña auditada, prueba unitaria (13/13) y ascenso en vivo (`New → Silver`) en Testnet.
- **`v1.16` — Selector de Contrato en Tiempo de Ejecución (`localStorage`) y Default `v1.15`:** Se agregaron botones de presets de despliegue, entrada personalizada `C...` persistida en `localStorage` y restablecimiento en un clic en `TestnetStatusBar`.
- **`v1.17` — Manifiesto Versionado de Despliegues (`testnetDeployments.json`) y Endurecimiento de Build en Vercel:** Se centralizaron los despliegues de Testnet y `defaultEventId` en `frontend/src/config/testnetDeployments.json` y se fijaron `installCommand`/`buildCommand`/`outputDirectory` en `frontend/vercel.json`.
- **`v1.18` — División de Código Vite (`manualChunks`):** Se separaron `@stellar/*`, `react-vendor` e `icons-vendor` en chunks independientes, reduciendo el bundle principal de `812.54 kB` a `62.10 kB` (`16.57 kB` gzip) en `v1.18` (actualmente **`131.04 kB`** / `31.00 kB` gzip tras incorporar pagos con billetera, localización al español, selector de rol y rediseño editorial) con cero advertencias.
- **`v1.19` — Conexión de Billetera Stellar (Freighter) y Saldo XLM en Testnet:** Se agregó detección sin custodia de Freighter, restauración pasiva de sesión, saldo XLM en vivo desde Horizon Testnet (con manejo limpio de cuentas `404` sin fondos) y advertencias de red incorrecta.
- **`v1.20` — Nueva Función On-Chain `assign_event_co_organizer` (Co-Organizadores Delegados):** Se agregaron `assign_event_co_organizer` + `get_event_co_organizer` con `CoOrganizerAssignmentReceipt`, `CoOrganizerAssignedEvent`, `DataKey::EventCoOrganizer`, `AlreadyAssigned = 14`, prueba unitaria (`14/14`) y TX multi-actor en Testnet (`0ea821d4…4abcb5`).
- **Mejoras Post-`v1.20` de UX, Pagos, Privacidad y Rediseño Editorial (en `main`, contrato activo `v1.20`):**
  - **Pago Testnet en la App ("Pago al toque" `SHIP-S97KF8`):** Se agregaron `sendTestnetXlmPayment` (`Horizon.Server` + `Memo.text('SHIP-S97KF8')` + Freighter `signTransaction`), `TestnetPaymentModal.tsx` con memo en texto plano, `txHash` copiable, enlace a Stellar Expert, detección robusta `isTestnetNetwork` + fallback `getNetworkDetails`, flujo `Cambiar a Testnet` / `Re-verificar` y restauración pasiva al montar con avisos acotados (`errorScope`).
  - **Localización Completa al Español y Rediseño E4C + Meridian Lisbon:** Se localizó el 100% de la interfaz al español cotidiano (`index.html` `lang="es"`, niveles `Oro`/`Plata`/`Nuevo`/`Restringido`), se incorporó la estética editorial cálida `#F7F6F1` con acentos `Instrument Serif` y curvas doradas `#C89D3C`, y se agruparon los controles técnicos dentro de `Opciones técnicas` colapsado por defecto.
  - **Selector Estricto de Rol MVP y Guardrails de Privacidad (Misión 06):** Se sumó `RoleEntryGate.tsx`, aislamiento estricto entre paneles, invitados de demostración pseudonimizados (`Invitado #01 · Pase Verificado`) y `PrivacyTermsModal.tsx`.
  - **Endurecimiento de Seguridad, RBAC Fail-Closed y Migraciones `0002` → `0004` (`05b2733` → `708cf56`):** Se implementó Supabase Auth (`useAuthSession.ts`, `supabaseAuth.ts`), tabla autoritativa `user_roles`, QR efímero con TTL/nonce y RPC atómico `consume_door_checkin_nonce`, registro de consentimiento `user_consents` + tickets auditables de baja (`request_user_data_deletion`), `SET search_path = public, pg_temp`, revocación de `anon` y persistencia de inscripciones `event_rsvps` con RPC `confirm_event_rsvp`.
  - **Resolución de Issue #1 (`PR #2`, `43df2b9`) y Fix de Vercel Root Directory:** Se aclaró la distinción entre Asistente y Organizador desde el primer vistazo en el acceso, se reforzó el aviso de privacidad/consentimiento en `RoleEntryGate`, `PrivacyTermsModal` y `AttendeePass`, y se fijó `Root Directory = frontend` en Vercel para builds automáticos por Git.
  - **Dashboard `Mis Inscripciones` y Migración `0005` (`PR #3`, `e929116`):** Se creó `AttendeeRsvpDashboard.tsx` (contadores y listado de `Adentro` / `Pendiente` / `Rechazado` + estado vacío), se actualizó `Próximos Encuentros` con estado real, botón interactivo `Inscribirme` y `Restringido` por nivel requerido, y se agregó `0005_event_rsvp_statuses.sql`.
  - **Identidad de Marca y Rediseño Editorial Unificado `1120px` (`21cf9ba` → `956d2a6`):** Se integraron `/meritgate-logo.jpg`, `/favicon.svg` y `MeritGateBrand.tsx`; se rediseñó la portada de acceso en 2 columnas estilo LinkedIn con ilustración SVG inline `520×520`, modo oscuro opcional y contenedor único `1120px`, replicando el sistema visual unificado (`#f5f3ec`, `#efece3`, `#fdfcf8`, `#111827`, `#c9a227`, `#2f7d4f`) en todos los dashboards.

---

## 15. Despliegues en Vivo y Verificación en Stellar Testnet

### Identidades Multi-Actor Utilizadas en Testnet
- **`meritgate-admin` (Admin / Auditor / Tesorería):** `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO`
- **`meritgate-organizer` (Organizador Curado):** `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW`
- **`meritgate-attendee` (Asistente):** `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR`
- **Token de Comisiones (SAC XLM Nativo en Testnet):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`

### Matriz Consolidada de Verificación en Testnet

| Versión | Nueva Función Pública | Contract ID | Tamaño WASM | TX en Vivo (Stellar Expert) |
| :--- | :--- | :--- | :---: | :--- |
| **`v1.7`** | `approve_organizer` (despliegue inicial) | `CD25DDXJCYBF72GGIKAE55R6OGIRQ77RGJKUBYU6N3TEYMJYZI7LNFTZ` | 15,679 B | [ddb32c66…71ea04](https://stellar.expert/explorer/testnet/tx/ddb32c665256374737fc2ce6b4ab3c6d3beb3332d4c587c2073a7687fa71ea04) |
| **`v1.10`** | `record_exclusion_attempt` | `CDEMD2LGRAGBEY35CBPS6ILPMDTLNAFC2MUPFFV5HTQ6DMDDJBAYX6A6` | 17,724 B | [147d0c5d…28e396](https://stellar.expert/explorer/testnet/tx/147d0c5dad6aa339c7cfeec974066137e0bf9660ebb7e7e77508466ece28e396) |
| **`v1.11`** | `rehabilitate_attendee` | `CAYNXF2G42XABEF6NUQNICUGL6X3ORTSJWEKAK5OOCNEEY72TMQ2BH3Y` | 19,378 B | [80194782…a37272](https://stellar.expert/explorer/testnet/tx/801947825c62ca8de5463473a754436e0ec1050e953f50ee764ffcfa46a37272) |
| **`v1.12`** | `close_event` | `CCU4CROZUQEJS4CUGMCOOH5EFH5W6URSGYYJ7UBFVHB6HIG5RSLXRCWO` | 21,261 B | [d2d5e422…77ba9a](https://stellar.expert/explorer/testnet/tx/d2d5e422827afca05c8395d4f46fd7fc2f66f841e89b595582a75a24b977ba9a) |
| **`v1.14`** | `settle_validation_fee` (`0.10 XLM` SAC) | `CAPHTYZJT2J2YYDX6FJ2S5XQRH2LSBHCYLX5HVHMYKCEFO66RQXYC2Y2` | 24,523 B | [b8caa175…064a4f](https://stellar.expert/explorer/testnet/tx/b8caa175934c404612ec0bc0eddee57a51c7f8e83243ac6b9088ba69f8064a4f) |
| **`v1.15`** | `evaluate_reputation_tier` (`New → Silver`) | `CAAV6WTQ3R66NFTUSARSAWCTRCLYMOIWYX63IXQHPR2S43CX2FGJO4P3` | 27,168 B | [10ad8b4c…bc6f1b](https://stellar.expert/explorer/testnet/tx/10ad8b4c79b5d0bb4ae19ef75032fa240531784aafbc88b9640eb06b3bbc6f1b) |
| **`v1.20`** | `assign_event_co_organizer` (Evento `#3001`) | `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` | 29,555 B | [0ea821d4…4abcb5](https://stellar.expert/explorer/testnet/tx/0ea821d48eb526e41f1c052c525fe3f0661ad695cd7b5745588fd2e5434abcb5) |
| **Pago en App** | Freighter `Operation.payment` (`1 XLM`, memo `SHIP-S97KF8`, Ledger `#6271178`) | XLM Nativo (Horizon Testnet) | — | [b042424e…e2789f](https://stellar.expert/explorer/testnet/tx/b042424e36b15224032f5519c38419f3d1367cc195e49dd3d0f70bb305e2789f) |
| **La Bóveda (Demo Aislado)** | `init` + `claim` (`5,555 XLM`, código `"Ship It"`, 6/6 tests) | `CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL` | 4,980 B | [Despliegue](https://stellar.expert/explorer/testnet/tx/d528fabdc7ef60b5199432582c45e1cdafb0c8b80f633cfa808c2d1e916d4924) · [Fondeo 5,555 XLM](https://stellar.expert/explorer/testnet/tx/918c50a56a1f35e6a28c4d68b985d87451d9e425257da01ae3e8d36bf729dce3) |

---

## 16. Verificación Full-Stack y Configuración de Vercel

### Comandos Locales
```bash
# 1. Pruebas unitarias y de seguridad de los contratos Soroban (merit_gate 14/14 + vault 6/6) + Clippy
cargo test --manifest-path contracts/merit_gate/Cargo.toml --lib --locked
cargo test --manifest-path contracts/vault/Cargo.toml --lib --locked
cargo clippy --manifest-path contracts/merit_gate/Cargo.toml --lib --tests -- -D warnings

# 2. Compilar WASM optimizado de Soroban
stellar contract build --manifest-path contracts/merit_gate/Cargo.toml --optimize

# 3. Pruebas del servicio AI Review Auditor (2/2)
npm --prefix services/ai-review-auditor ci
npm --prefix services/ai-review-auditor test

# 4. Chequeo estricto de tipos y build dividido de producción del frontend
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run build
```

### Configuración de Build y Variables de Entorno en Vercel (`frontend/`)

Fijado en `frontend/vercel.json` (y configurable en **Vercel → Project Settings → Build & Development Settings**):
- **Root Directory:** `frontend`
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

El Contract ID y Event ID por defecto se cargan automáticamente desde `frontend/src/config/testnetDeployments.json` (`v1.20`). Variables `VITE_*` opcionales:

| Variable | Valor Recomendado en Testnet / Producción |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://<tu-proyecto>.supabase.co` *(requerido para Auth RBAC, `events`, `event_rsvps` y `user_consents`)* |
| `VITE_SUPABASE_ANON_KEY` | Clave pública `anon` de Supabase *(nunca `service_role`; el acceso se controla por RLS)* |
| `VITE_ENABLE_DEV_ROLE_SWITCH` | `false` en producción *(solo `true` en desarrollo local con `import.meta.env.DEV`)* |
| `VITE_STELLAR_NETWORK` | `TESTNET` *(por defecto)* |
| `VITE_SOROBAN_RPC_URL` | `https://soroban-testnet.stellar.org` *(alias de respaldo: `VITE_STELLAR_RPC_URL`)* |
| `VITE_HORIZON_TESTNET_URL` | `https://horizon-testnet.stellar.org` |
| `VITE_STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` |
| `VITE_SOROBAN_CONTRACT_ID` | `CDQXXKPEAPXIX3E345XAS4IHT5I7O4WE2EO2DS3D2K5ZE2TLZCG4FSVK` *(por defecto `v1.20` — alias de respaldo: `VITE_MERITGATE_CONTRACT_ID`; configurable en tiempo de ejecución vía `localStorage`)* |
| `VITE_DEFAULT_ADMIN_ADDRESS` | `GCZRT2JSG7JMFBLOLT4SWEBVQBO6DBWWUOPECO62N42J2PLXUXZZPBBO` |
| `VITE_DEFAULT_ORGANIZER_ADDRESS` | `GC3NERVWXH7RJ63JDX62ASTBR3UYCNMRYIKSEI7Y36MDRBSXTY73CLRW` |
| `VITE_DEFAULT_ATTENDEE_ADDRESS` | `GAGNRMKT4ICBV34P3ELIPFON6775EVLJ2KEWXNWAUD4SLFWY6G677HCR` |
| `VITE_DEFAULT_EVENT_ID` | `3001` |
| `VITE_VAULT_CONTRACT_ID` | `CAQLPGINWWQ3EG4WCRHJHUIPSDDDAF57U3WMNESCSBJY5QM2HWLI4YLL` *(contrato aislado del desafío La Bóveda en Testnet)* |
