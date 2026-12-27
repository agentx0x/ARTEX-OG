<div align="center">

# ARTEX

AI autonomous penetration testing system (Go backend + Next.js frontend)


🌐 **Online Demo**: [https://artex-demo.vercel.app/](https://artex-demo.vercel.app/)

</div>

---

## Screenshot preview

> See the [Online Demo](https://artex-demo.vercel.app/) for the full interactive experience.

| Dashboard (Overview/Token Consumption/Activity Flow) | Task List |
| :---: | :---: |
| ![Dashboard](screenshots/dashboard.png)| ![Task](screenshots/tasks.png)|

| Task · Execution process (session/tool call) | Exploration link |
| :---: | :---: |
| ![Execution process](screenshots/sessions.png)| ![Exploration link](screenshots/graph.png)|

| Discover | Assets |
| :---: | :---: |
| ![Discover](screenshots/findings.png)| ![Asset](screenshots/assets.png)|

| Asset Overlay (Force-Directed Layout · Measured Highlighting · Node Collapse and Expand) |
| :---: |
| ![Asset coverage map](screenshots/assets_test.png)|

| Traffic recording | Human-in-the-loop conversation |
| :---: | :---: |
| ![Traffic](screenshots/traffic.png)| ![Conversation](screenshots/chat.png)|

| Agent Management | LLM Configuration |
| :---: | :---: |
| ![Agent](screenshots/agents.png) | ![LLM](screenshots/llm.png) |

| Interception approval | Backend log |
| :---: | :---: |
| ![Intercept](screenshots/intercept.png)| ![Log](screenshots/logs.png)|


---

## Approval record details

Global "Approval Records", "Interception Approval" within tasks, and approval cards in conversations can all be expanded to view details. Display structure reference
[AegisHook's approval detail component](https://github.com/RuoJi6/AegisHook/blob/main/web/src/components/CallDetail.vue), adapted to ARTEX's components and theme:


## Asset synchronization (ScopeSentry)

Supports syncing asset data directly from [ScopeSentry](https://github.com/Autumn-27/ScopeSentry), avoiding duplicate reconnaissance:

- Fill in the ScopeSentry address and API Key on the "**Asset Synchronization**" page to access the data source;
- Select the target and asset type to be synchronized (domain name / subdomain / IP / port / site / endpoint...) according to the **project** or **task** dimension;
- One-click import and merge according to the company's asset range, and directly enter the ARTEX asset map for agent exploration.

---

## Installation

> Depends on database **PostgreSQL**; exploration requires configuring **LLM** (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY`, which can also be configured in the UI).

### Method 1: One-click installation script (recommended)

```bash
git clone https://github.com/Autumn-27/ARTEX.git
cd ARTEX
./install.sh
```

The script will: detect/automatically install Docker → let you choose **① All Docker** or **② Compile and run locally**:

- **① All Docker**: Fill in a Postgres password (you can press Enter to make it random) → automatically write `.env` → `docker compose up -d`.
- **② Local operation**: Select the database (connect to an existing one/start one with Docker) → generate `config.json` → `go` compile the embedded single binary → start.

After installation, open **http://localhost:8787** (visit `/setup` on first launch to set the admin password).

### Method 2: Docker Compose (manual)

```bash
git clone https://github.com/Autumn-27/ARTEX.git
cd ARTEX
cp .env.example .env # Fill in POSTGRES_PASSWORD, optional ANTHROPIC_API_KEY
docker compose up -d # Pull autumn27/artex image + postgres
# → http://localhost:8787
```

The image already contains commonly used tools (ripgrep/curl/vim/npm/nmap...); `./skills` and `./data` are persisted by binding mounting.

The remote MCP can be selected as `http` (Streamable HTTP) or `sse` (legacy SSE) in the system settings.
Older versions of SSE services usually use `GET /sse` to establish event streams, and then return them through the service.
`/message?sessionId=...` receives JSON-RPC requests; when configuring, fill in the URL as `/sse` and click the request header
`Authorization=Bearer <token>` fill in.

### Method 3: Download precompiled binaries (Releases)

Download the zip for your platform from [Releases](https://github.com/Autumn-27/ARTEX/releases). After extracting, you will have `artex` + `start.sh` (`start.bat` on Windows) + `skills/` + `config.example.json`:

```bash
cp config.example.json config.json # Fill in the database connection
./start.sh                           # → http://localhost:8787
```

> Please start using `start.sh` / `start.bat` instead of running `./artex` directly. It acts as a supervisor script that restarts the process based on the exit code, and **the in-app one-click update relies on it to swap binaries**. Running `./artex` directly will not auto-restart after an update.
> Permanent background: `nohup ./start.sh >artex.log 2>&1 &`.

### Method 4: Compile single binary from source code

```bash
# 1) Front-end static export
cd web && npm ci && npm run build:static && cd ..
# 2) Copy into the embedded directory
cp -r web/out server/webui/dist
# 3) Compile (-tags embedui only embeds the front end)
CGO_ENABLED=0 go build -tags embedui -o artex ./cmd/artex
./start.sh
```

### Method 5: Build a cross-platform Release compressed package

`build.sh` will first build and embed the front end, then use Go linker to remove debugging information and compress the release file into zip. Release mode generates zip packages for Linux amd64/arm64, macOS amd64/arm64 and Windows amd64 by default:

```bash
./build.sh --release
# Product: dist/artex-0.3.3-*.zip
```

UPX self-extracting binaries may be incompatible with some Linux kernels, virtualization environments, or security policies and therefore are not enabled by default. You can use `ARTEX_TARGETS` to customize the target; when confirming that the target operating environment is compatible, you can explicitly pass in `--upx` to further reduce the binary size:

```bash
ARTEX_TARGETS=linux/amd64,windows/amd64 ./build.sh --release
./build.sh --target linux/amd64 --upx
```

---

## Update and upgrade

> Upgrading only changes the program and leaves the data unchanged: Postgres data volumes `pgdata`, `./data` (jwt.key / SQLite, etc.), and `./skills` will be retained. **Database migration does not need to be performed manually** - `artex` will re-run `schema.sql` (including `ADD COLUMN` / `CREATE INDEX IF NOT EXISTS`) idempotently every time it is started, that is, "migrate upon restart". It is still recommended to back up `./data` and the database before upgrading.

### Method 1: One-click page update (recommended)

In the **Version and Update** card of the **System Configuration** page (sidebar "System Configuration" → `/system/settings`), you can check and install the new version directly without logging in to the server.

After clicking "Update": Download the release package of the current platform → Compare Release's `SHA256SUMS` → Use `-h` to smoke test the new binary → Temporarily save it as `artex.new` → Exit the program, restart it with `start.sh` / `start.bat` and complete the replacement. The page will automatically wait until the new version is online and refreshed.

- **Failure will not leave bad programs**: If the verification or smoke fails, discard the temporary file and continue to run the current version; if the new version fails to start three times in a row, it will automatically roll back to `artex.old` (the failed one is reserved as `artex.failed` for troubleshooting).
- **Can be rolled back at any time**: The previous version remains as `artex.old`, and there is "Rollback to the previous version" on the card. Note that the database structure will not be rolled back.
- **Update will interrupt running tasks** - The update will restart, please do it when you are free.
- **No updates for development builds**: Disabled when the version number is `dev` or `git describe` with a suffix to prevent the official version from overwriting the local debugged binary.
- **Only change the program under Docker, not the image**: Tool chains such as playwright / nmap in the image will not be upgraded, and `docker compose up -d` will return to the version that comes with the image after rebuilding the container. To upgrade together with the image, please use `docker compose pull artex && docker compose up -d artex`.
- When accessing GitHub requires a proxy, just configure **global proxy** on the same page, and the update link will use it. Updates are only downloaded from GitHub domains and force HTTPS.

### Method 2: Update script with one click

```bash
cd ARTEX
./update.sh
```

The script first selects `git pull` to pull the latest code, and then allows you to select **① Docker update** or **② Local compilation update** (corresponding to `install.sh`):

- **① Docker**: You can specify the target image tag (press Enter to use `ARTEX_TAG` from `.env`, the default is `latest`) → `docker compose pull` → `docker compose up -d` (the new image will be automatically migrated after restarting).
- **② Local**: Rebuild the front-end static product → Recompile `./artex` (restart the process after completion to take effect).

### Method three: Docker Compose (manual)

```bash
cd ARTEX
git pull # Update compose/script (optional)
# Specify version: Set ARTEX_TAG=v0.2.0 in .env; if not set, use latest
docker compose pull artex
docker compose up -d artex # Replace with new image and restart → Automatically migrate schema
docker image prune -f # Clean up old images (optional)
```

### Method 4: Precompiled binaries (Releases)

Download the new version zip from [Releases](https://github.com/Autumn-27/ARTEX/releases), stop the old process, overwrite `artex` and `skills/` (keeping your `config.json` and `data/`), and restart:

```bash
cp -r <decompression directory>/skills ./ && cp <decompression directory>/artex ./
./start.sh
```

### Method 5: Compile from source code

```bash
git pull
cd web && npm ci && npm run build:static && cd ..
cp -r web/out server/webui/dist
CGO_ENABLED=0 go build -tags embedui -o artex ./cmd/artex
# Restart ./start.sh
```

---

## Configuration

**Database** (`config.json`, or overridden with environment variable `ARTEX_PG_DSN`):

```json
{
  "database": {
    "host": "127.0.0.1", "port": 5432,
    "user": "artex", "password": "yourpass",
    "dbname": "artex", "sslmode": "disable"
  }
}
```

**LLM**: `export ANTHROPIC_API_KEY=sk-...` (or `OPENAI_API_KEY`), which can also be filled in on the "LLM Configuration" page of the UI.
Optional: `ARTEX_LLM_PROVIDER`/`ARTEX_LLM_MODEL`/`ARTEX_LLM_BASE_URL`/`ARTEX_LLM_PROXY`.

**Concurrency**: The number of work agents for each task is configured in "System Settings" (default 3).

**Commonly used parameters**: `./start.sh -addr :8787 -proxy :8788` (`-addr` front-end + API, `-proxy` traffic recording agent). The startup script will transparently pass the parameters to `artex` as they are.

### Reverse proxy deployment (HTTPS / open 443 only)

Both the front-end and API/SSE are provided by the same back-end port (default `:8787`). The real-time activity stream defaults to the same origin address, so there is no need to configure `NEXT_PUBLIC_SSE_BASE`. The public network only opens 443, leaving 8787 on the intranet.

SSE is a long connection + continuous push. In reverse generation, buffering must be turned off, otherwise the browser can connect but cannot receive events (shown as the activity stream keeps spinning). Nginx example:

```nginx
server {
    listen 443 ssl;
    server_name your.domain.com;
    # ssl_certificate / ssl_certificate_key ...

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE key items: Off buffering, long timeouts, HTTP/1.1
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
    }
}
```

> Only when SSE needs to go to a source different from the page (such as an independent subdomain), `NEXT_PUBLIC_SSE_BASE` is set during the **build period** (this variable is solidified into the static package at `next build`, and is invalid when the container is running).

---



## develop

### Manual vulnerability retesting

The "Retest" tab of the task details allows you to select the vulnerabilities of this task in pages, view previous conclusions and evidence, and manually initiate a retest. After startup, the current tab will be retained and the circle icon and "under retest" will be displayed; the vulnerability status will be updated simultaneously after confirmation of repair.

Click "Retest" in the operation area of each row of the vulnerability list, or click "Initiate retest" in the "Vulnerability Retest" area of the vulnerability details, fill in the optional repair version, test conditions or restrictions, the system will create an independent retest Agent session, and retain the current page after startup. The tiling of the list, grouping by tasks, and asset view all support this entry; when the retest is running, the circle icon and "Retesting" are displayed. When you need to view it, click to enter the corresponding session, and "Retest" is restored after the end. Retesting does not require restarting the original scanning task. The conclusions are divided into "still reproducible", "fixed" and "unconfirmable". Each conclusion, evidence and session link are saved in the vulnerability details.

When the new version of the backend is launched for the first time, the editable "Vulnerability Retest" (`retester`) Agent will be preset. Prompt words, LLM, operating budget and tools can be configured in Agent management. By default, the bound LLM is used. If not bound, the global activation configuration is used. When the retest session is successfully completed and the conclusion is "Fixed", the system automatically changes the vulnerability processing status to "Fixed"; the execution, failure, stop, or other conclusions remain in their original status. Original evidence and reports are always retained. You can also manually select "Repaired" in the status drop-down menu. Existing sessions can be reused when the same vulnerability is being retested, and can be reinitiated after stopping, failing or restarting the service.

The history of this version is viewed through vulnerability details and sessions. It is not yet included in vulnerability report export or task archive packages, nor is it automatically associated with traffic packages. Demonstration mode only generates explicitly annotated simulation records and does not request real targets.

### Run and test locally

```bash
./dev.sh # Backend(:8787) + Traffic proxy(:8788) + Frontend next dev(:5173) → http://localhost:5173
```

- Backend: `go run ./cmd/artex` (without `-tags embedui`, the front end is not embedded)
- Front-end: `cd web && npm run dev` (`/api` is reversed to the back-end, with hot update)
- Test: `go test ./...`
- Mock preview (no backend): `cd web && NEXT_PUBLIC_MOCK=1 npm run dev`

---

## System technical architecture

ARTEX is an **LLM multi-agent driven autonomous penetration testing system**: a single Go backend (with embedded Next.js frontend) + PostgreSQL, with agent capabilities powered by the [`norma`](https://github.com/Autumn-27/norma) SDK (`agentcore` / `tool` / `permission` / `harness` / `memory` / `transcript`). At its core is a **dual-graph architecture** along with two autonomy mechanisms: **process-level information exchange between workers** and **planner multi-round shared todolist to stabilize attack chains**.

### overall stratification

```mermaid
flowchart TB
  subgraph FE["Front-end Next.js (go:embed embedded single binary)"]
    UI["Dashboard · Tasks · Assets · Overlays · Traffic · Workspace · System Configuration"]
  end
  subgraph SRV["server（Go net/http）"]
    API["REST /api/* JWT Authentication SSE"]
    ENG["engine scheduling loop"]
    MGR["Manager task/engine/store life cycle"]
  end
  subgraph AG["agent（norma SDK）"]
    GO["goals goal decomposition + extraction range"]
    PL["planner planner (the only intention generator)"]
    WK["worker Executor ×N"]
    MA["mainagent People in the Loop"]
  end
  subgraph DB["PostgreSQL"]
    AGRAPH["Asset map | assets / companies / task_scope"]
    EGRAPH["exploration_nodes / anchors / activity"]
  end
  subgraph SUB["Support subsystem"]
    PROXY["Traffic recording proxy MITM + CA trace"]
    GUARD["guard/intercept tool approval gate"]
    ENR["enrich DNS / HTTP asynchronous completion"]
    EXT["MCP · skills · memory · report"]
  end

  UI -->|HTTP| API
  API --> MGR --> ENG
  ENG --> PL
  ENG --> WK
  API --> MA
  API --> GO
  PL --> DB
  WK --> DB
  MA --> DB
  GO --> DB
  WK -->|"Bash / HTTP traces throughout the process"| PROXY
  WK --> GUARD
  WK --> ENR
  PL -.-> EXT
  WK -.-> EXT
  MA -.-> EXT
```

| Layers | Responsibilities |
| --- | --- |
| **Front-end** | Next.js static export, `go:embed` embedded into single binary; visual tasks/assets/exploration links/overlays, human-in-the-loop dialogue |
| **server** | `net/http` routing + JWT authentication + SSE; `Manager` life cycle of hosting tasks, engines, and DB stores |
| **engine** | One `plannerLoop` + N worker goroutines per task; intent to receive, timeout/pause/drain |
| **agent** | goals/planner/worker/mainagent, `ToolSet` Expose dual graph as LLM tool |
| **db** | Postgres implementation of dual graphs (pgx); schema comes with `go:embed` and idempotent table creation every time |
| **Support** | Recorded MITM agent, approval gate, asynchronous completion, MCP/skill/memory/report |

### Dual graph architecture: exploration graph + asset graph

The system splits "**What is the target**" and "**To what extent** has been measured" into two pictures that are independent of each other and connected through anchor points:

- **Asset Graph (global sharing)**: The same asset truth value library across tasks. The node is `root_domain / subdomain / ip / service / app / endpoint` and belongs to the company; the parent-child relationship of domain name → subdomain → service → endpoint and the deduplication key are all calculated by the program, and the agent only submits the original information.
- **Exploration Graph (independent per task)**: the reasoning and progression of a task. Nodes are `goal / intent / fact / finding / hint`, connected by `spawns / derived_from / yields / proves` edges into a **lineage chain** answering which direction was derived from which facts and what it produced.
- **The two pictures are connected by anchor points**: `exploration_anchors(node_id, asset_id)` Anchor the intentions/facts/vulnerabilities to specific assets - so you can not only see which assets it targets from the "exploration direction", but also check back from "a certain asset" which intentions it has been tested in this task and what facts it has obtained. This also supports **Asset Test Coverage** and **Asset Coverage** (Assets in Range + Tested Highlighting).

```mermaid
flowchart LR
  subgraph EG["Exploration graph (each task is independent·propulsion chain)"]
    direction TB
    G["goal goal"]
    I1["intent intention A"]
    F1["fact fact"]
    I2["intent intention B"]
    FD["finding vulnerability"]
    G -->|spawns| I1
    I1 -->|yields| F1
    F1 -->|derived_from| I2
    I2 -->|proves| FD
  end
  subgraph AG["Asset graph (global sharing · truth library)"]
    direction TB
    RD["root_domain"]
    SD["subdomain"]
    SV["service"]
    EP["endpoint"]
    RD --> SD --> SV --> EP
  end
  I1 -. anchor .-> SD
  F1 -. anchor .-> SV
  I2 -. anchor .-> EP
  FD -. anchor .-> EP
```

> Division of work: **planner** reads the exploration map situation, determines the target, and only sends **intent** to the frontier when there is a new direction that is not covered; **worker** receives **an intention**, executes it with real tools, writes new assets/facts/vulnerabilities back to the two maps and then stops. The asset graph is the shared facts, and the exploration graph is the advancement chain of each task.

### Engine and intent life cycle (a closed loop of exploration)

The engine is an **event-driven** closed loop: as soon as the graph changes, the planner is awakened, the planner sends the intention, the worker executes the intention and writes it back, and the writing back triggers the next round - until the goal is proven (`prove_goal`).

```mermaid
sequenceDiagram
  autonumber
  participant EV as graph change debounce
  participant P as planner
  participant FR as frontier intent queue
  participant W as worker
  participant PX as record agent
  participant DB as double picture + activity

  EV-->>P: wake up
  P->>DB: read situation (graph_overview prefetch + coverage/scope)
  P->>FR: Send 0..N intents (with asset_ids)
  Note over P,FR: Most Awakenings 0 - no new direction ends
  W->>FR: claimNext claims an intention
  W->>DB: Take the original asset of the intended asset_ids as the initial information
  W->>PX: real tool execution (Kali / Bash / HTTP)
  PX-->>W: Response (full trace + CA verification)
  W->>DB: write back fact / asset / finding + each step activity
  DB-->>EV: Picture change
  EV-->>P: Wake up again (closed loop)
```

### Process-level information exchange between workers

During an in-depth exploration, many valuable observations (a certain error, a certain response, a certain hidden parameter) appeared in the **execution process** of a worker, but they may not be written as formal facts. In order to avoid duplication of work and allow workers on the link to stand on each other's shoulders, workers have the ability to **cross work retrieval processes**:

- `search_all_worker_traces(q)`: Search by keyword in the execution process of other work in this task (automatically exclude the step of your own intention), the hit item is `intent_id`;
- `list_worker_traces` / `get_worker_trace(intent_id, step_ids=[…])`: First check which work has been run, and then exchange the details of the complete content of the specific steps of a certain work.

In this way, even if there is no corresponding fact on the exploration graph, subsequent workers can reuse observations from other people's processes - information flows between workers at the granularity of "execution process", and the boundaries remain unchanged (each worker still only does the intention he received).

```mermaid
flowchart LR
  WA["worker A (Intent #12)"] -->|"Each step activity"| ACT[("Exploration diagram · activity process library")]
  WB["worker B (Intent #34)"] -->|"Every step activity"| ACT
  WC["worker C (Intent #56)"] ==>|"1) search_all_worker_traces(q)"| ACT
  ACT ==>|"2) Steps to hit A/B (exclude yourself)"| WC
  WC ==>|"3) get_worker_trace(id, step_ids)"| ACT
  ACT ==>|"4) Return the complete process content"| WC
```

### planner multi-round sharing todolist → stable attack link

The real attack chain is often a multi-step sequence with dependencies (for example: discover the injection point → obtain the credentials → transverse → escalate privileges). Sending these in parallel at once will only lead to chaos. The planner therefore holds a planning to-do list that is retained by task and shared across wake-ups:

- The planner is event-driven - it is awakened as soon as the graph changes, but each awakening is a new session; the shared todolist allows it to record a serial utilization chain once, and then gradually dispatch intentions according to dependencies in subsequent rounds, instead of pre-expanding the entire chain in one round;
- Each round only assigns intentions to the next step of "the previous steps have been completed and the facts it depends on already exist", and the list is updated as the progress progresses (steps that have been satisfied by the facts are marked as completed).

```mermaid
flowchart TB
  subgraph TODO["Shared todolist (retained by task·resident across wakes)"]
    direction LR
    T1["1 injection point [Completed]"]
    T2["2 Obtaining credentials [in progress]"]
    T3["3 horizontal [to be fronted]"]
    T4["4 Privilege Elevation [To be preset]"]
    T1 -.Prerequisite satisfies .-> T2 -.-> T3 -.-> T4
  end
  R1["The first round of awakening faction intention①"] --> T1
  R2["Round 2 (①output fact) faction intention②"] --> T2
  R3["Round 3 (②output fact) faction intention③"] --> T3
```

Therefore, the attack chain still advances stably, without duplication, and in an orderly manner in an "event-driven + stateless session" environment - this is the key to ARTEX being able to autonomously complete the multi-step exploit chain.

---

## Communication group

Scan the QR code to follow the WeChat official account **SecSentry**, and send private messages in the background of the official account to join the group for communication.

<div align="center">

<img src="screenshots/wx.png" alt="WeChat public account SecSentry" width="480" />

</div>

---
## Reference

https://github.com/oritera/Cairn


## License and Disclaimer

### Open source agreement

This project is licensed under **GNU Affero General Public License v3.0 (AGPL-3.0)**. For complete terms, please see the [LICENSE](LICENSE)file in the root directory of the warehouse.

This means that anyone can freely use, modify and distribute this project, but **derivative works must also be open source** under AGPL-3.0**; in particular, **if you modify this project and provide it to users through the network (such as deploying it as an online service), you must also disclose the corresponding complete source code to these users**.

> ⚠️ **IMPORTANT NOTE**: The open source agreement itself does not restrict the use of the software. The following "Usage Restrictions" and "Disclaimer" are additional agreements and solemn statements from the author to users, please be sure to abide by them.

**ARTEX is only for personal learning, code research and local technical verification, and may not be used to initiate actual testing of any online system or website. **

### Allowed scope of use

- It can only be used to **read, study and research the source code of this project**, and to verify the technical principles in a **local isolation environment**;
- Suitable for non-offensive purposes such as personal study, academic research, code review, etc.

### Prohibited matters

- **It is strictly prohibited to use this tool to scan, detect, exploit or attack any website, online service or networked system** (whether authorized or not, whether it is its own property);
- It is strictly prohibited to use this tool for any actual penetration testing, offensive and defensive confrontation, or production environment;
- It is strictly prohibited to use this tool for illegal intrusion, data theft, extortion, denial of service or any destructive or criminal activities;
- It is strictly prohibited to use this tool to engage in activities that violate the laws and regulations of the country/region where you are located.

### Compliance responsibilities

Users must abide by all laws and regulations on network security, data protection and computer crime in the country/region where they are located (including but not limited to the "Cybersecurity Law", "Data Security Law", "Personal Information Protection Law" and relevant judicial interpretations in mainland China). **All legal responsibilities and consequences arising from the use of this tool are borne by the user. **

### Disclaimer

This item is provided "AS IS" without warranty of any kind, either express or implied. The authors and contributors are not responsible for any direct or indirect losses, data loss, system damage or legal disputes resulting from the use of this tool (regardless of whether it is used improperly). **Downloading, installing or using this project means that you have read, understood and agreed to all the above terms. **
