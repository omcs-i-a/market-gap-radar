# market-gap-radar 基本設計

## 1. 設計方針

このアプリは 1 つの大きな research workflow を、単一 session state に積み上げる構造とする。

設計上の優先順位は次の通り。

- session state の一貫性
- file-based persistence
- Route Handler 経由の Ollama 呼び出し
- UI の明快さ
- DB 移行しやすい素直な分割

## 2. システム構成

```mermaid
flowchart TB
  subgraph Browser
    PAGE[Workflow Page]
  end

  subgraph NextServer[Next.js Server]
    RH[Route Handlers]
    STORE[Session Store]
    ENGINE[Session Machine]
    SCORE[Scoring Logic]
    OCLIENT[Ollama Client]
  end

  subgraph LocalResources[Local Resources]
    JSON[data/sessions/*.json]
    SEED[data/seeds/initial-themes.json]
    OLLAMA[localhost:11434]
  end

  PAGE --> RH
  RH --> STORE
  RH --> ENGINE
  RH --> SCORE
  RH --> OCLIENT
  STORE --> JSON
  STORE --> SEED
  OCLIENT --> OLLAMA
```

## 3. ディレクトリ方針

```text
app/
  api/
  globals.css
  layout.tsx
  page.tsx
  sessions/[sessionId]/page.tsx
components/
lib/
types/
data/
  sessions/
  seeds/
docs/
```

## 4. 画面設計

### 4.1 画面一覧

- `/`
  session 開始と保存済み session 一覧
- `/sessions/[sessionId]`
  research process 画面。今やる STEP にだけ集中する
- `/sessions/[sessionId]/result`
  全 STEP の出力をまとめて確認する結果画面

### 4.2 メイン画面構成

```mermaid
flowchart TD
  A[/] --> B[/sessions/:id]
  B --> C[Theme]
  C --> D[Related Themes]
  D --> E[Queries]
  E --> F[Evidence]
  F --> G[Findings]
  G --> H[Scoring]
  H --> I[Decision]
  I --> J[LP Hypothesis]
  J --> K[/sessions/:id/result]
```

### 4.3 UI 方針

- process 画面では active step を 1 つだけ大きく見せる
- 完了済み step は短い要約として見せる
- 次の step が自然に分かる導線にする
- result 画面では全 step を構造化して見せる
- コピーは短く保つ
- ダッシュボード風の密度にしない

## 5. ドメイン設計

### 5.1 中心エンティティ

- `ResearchSession`
- `EvidenceItem`
- `StructuredFinding`
- `ScoreSet`
- `Decision`
- `LpHypothesis`

### 5.2 保存戦略

- 1 session = 1 JSON file
- 保存時は全体を書き戻す
- DB 風な正規化はしない
- store 層を分けて将来差し替えやすくする

```mermaid
flowchart LR
  UIUpdate[UI action] --> Load[load session]
  Load --> Transform[append/update in server]
  Transform --> Save[save full JSON]
  Save --> Return[return latest session]
```

## 6. API 方針

### 6.1 Route 一覧

- `POST /api/sessions`
- `GET /api/sessions/[sessionId]`
- `PATCH /api/sessions/[sessionId]`
- `POST /api/themes`
- `POST /api/queries`
- `POST /api/findings`
- `POST /api/scoring`
- `POST /api/decision`
- `POST /api/lp-hypothesis`

### 6.2 API 設計原則

- 毎回 session 全体を返す
- hidden state を持たない
- 各 route は session を読み、更新し、保存して返す
- LLM 結果はそのまま保存せず、必要 schema に整形する

## 7. LLM 連携方針

```mermaid
sequenceDiagram
  participant UI as UI
  participant API as Route Handler
  participant OC as lib/ollama.ts
  participant OL as Ollama

  UI->>API: step request + session snapshot
  API->>OC: structured prompt
  OC->>OL: /api/chat
  OL-->>OC: JSON text
  OC-->>API: parsed payload
  API-->>UI: updated session
```

ルール:

- `lib/ollama.ts` に通信を集約する
- 初期は non-streaming のみ
- message-based input を使う
- structured JSON を強制する

## 8. スコア設計

LLM は次を出す。

- `pain`
- `frequency`
- `willingnessToPay`
- rationale

システムは次を出す。

- `opportunityScore`
- `signalDensity`
- threshold 判定

## 9. LP 設計

LLM は次を出す。

- target user
- pain summary
- value proposition
- hero copy
- assumed price
- assumed gross margin

システムは次を計算する。

- `requiredClicks`
- `allowableCpc`
- `cpa`
- `monthlyRevenue`
- `grossProfit`
