# market-gap-radar 詳細設計

## 1. 型設計

```mermaid
classDiagram
  class ResearchSession {
    +string id
    +string status
    +string createdAt
    +string updatedAt
    +ThemeSelection theme
    +ThemeSuggestion[] themeSuggestions
    +QuerySuggestion[] queries
    +EvidenceItem[] evidence
    +StructuredFinding[] structuredFindings
    +ScoreSet? scores
    +DecisionResult? decision
    +LpHypothesis? lpHypothesis
  }

  class ThemeSelection {
    +string label
    +string source
    +string? note
  }

  class ThemeSuggestion {
    +string label
    +string category
    +string reason
  }

  class QuerySuggestion {
    +string text
    +string intent
    +string reason
  }

  class EvidenceItem {
    +string id
    +string url
    +string quote
    +EvidenceSourceType sourceType
    +string author
    +string discoveredAt
    +string publishedAt
    +string notes
  }

  class StructuredFinding {
    +string id
    +string problem
    +string currentWorkaround
    +string affectedUser
    +string painSummary
    +string evidenceIds[]
  }

  class ScoreSet {
    +number pain
    +number frequency
    +number willingnessToPay
    +number opportunityScore
    +number signalDensity
    +string rationale
  }

  class DecisionResult {
    +string result
    +string reason
    +ThresholdCheck thresholdCheck
  }

  class ThresholdCheck {
    +boolean opportunityScore
    +boolean pain
    +boolean frequency
    +boolean willingnessToPay
  }

  class LpHypothesis {
    +string assumedTargetUser
    +string painSummary
    +string valueProposition
    +string heroCopy
    +number assumedPrice
    +number assumedGrossMargin
    +number editablePrice
    +number editableGrossMargin
    +number targetCv
    +number testBudget
    +LpEconomicsScenario[] scenarios
  }

  class LpEconomicsScenario {
    +number cvr
    +number requiredClicks
    +number allowableCpc
    +number cpa
    +number monthlyRevenue
    +number grossProfit
  }
```

## 2. session 保存設計

### 2.1 保存先

- `data/sessions/{sessionId}.json`

### 2.2 保存例

```json
{
  "id": "session_20260406_xxxx",
  "status": "draft",
  "createdAt": "2026-04-06T08:00:00.000Z",
  "updatedAt": "2026-04-06T08:15:00.000Z",
  "theme": {
    "label": "個人投資家の情報整理",
    "source": "seed"
  },
  "themeSuggestions": [],
  "queries": [],
  "evidence": [],
  "structuredFindings": [],
  "scores": null,
  "decision": null,
  "lpHypothesis": null
}
```

## 3. session 更新ルール

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> ThemeSelected
  ThemeSelected --> QueriesPrepared
  QueriesPrepared --> EvidenceCollected
  EvidenceCollected --> FindingsStructured
  FindingsStructured --> Scored
  Scored --> Decided
  Decided --> HypothesisPrepared
```

補足:

- 状態は進行表示用であり、各 STEP の存在チェックで更新する
- 更新は append-first とし、前段データを壊さない

## 4. ファイルストア詳細

### 4.1 `lib/session-store.ts`

責務:

- sessions ディレクトリの存在保証
- JSON 読み込み
- JSON 保存
- session 一覧取得
- 過去テーマ抽出

### 4.2 主要関数

```ts
createSession(seedTheme?: string): Promise<ResearchSession>
getSession(sessionId: string): Promise<ResearchSession | null>
saveSession(session: ResearchSession): Promise<void>
listSessions(): Promise<ResearchSession[]>
listHistoricalThemes(): Promise<string[]>
```

## 5. Route Handler 詳細

### 5.1 `POST /api/sessions`

処理:

1. seed テーマを読み込む
2. 新規 session を生成する
3. JSON に保存する
4. session を返す

### 5.2 `GET /api/sessions/[sessionId]`

処理:

1. sessionId から JSON を読む
2. 存在すれば返す
3. なければ 404

### 5.3 `PATCH /api/sessions/[sessionId]`

処理:

1. 現在 session を読む
2. evidence や editable LP 値など、手入力項目を反映する
3. `updatedAt` を更新する
4. 保存して返す

### 5.4 各 step API の共通フロー

```mermaid
flowchart TD
  A[request] --> B[load session]
  B --> C[validate required previous step]
  C --> D[call Ollama if needed]
  D --> E[compute deterministic fields]
  E --> F[merge into session]
  F --> G[save JSON]
  G --> H[response]
```

## 6. Ollama 詳細

### 6.1 `lib/ollama.ts`

責務:

- `http://localhost:11434/api/chat` に POST
- model は `gemma4:e2b`
- schema に沿う JSON を返すよう prompt を固定化
- JSON parse error を安全に扱う

### 6.2 呼び出しメソッド

```ts
chatJson<T>({
  systemPrompt,
  userPrompt
}): Promise<T>
```

## 7. scoring 詳細

### 7.1 LLM 出力

- `pain`
- `frequency`
- `willingnessToPay`
- `rationale`

### 7.2 システム計算

```mermaid
flowchart LR
  A[pain] --> D[opportunityScore]
  B[frequency] --> D
  C[willingnessToPay] --> D
  E[evidence counts] --> F[signalDensity]
  D --> G[threshold check]
  F --> G
```

式:

- `opportunityScore = 0.4 * pain + 0.3 * frequency + 0.3 * willingnessToPay`
- `signalDensity = repeatedSignals / totalSamples`

GO 判定:

- `opportunityScore >= 7.0`
- `pain >= 7`
- `frequency >= 6`
- `willingnessToPay >= 6`

## 8. LP 試算詳細

### 8.1 入力

- `targetCv = 30`
- `cvr = 3, 5, 10`
- `testBudget = 10000`
- `price`
- `grossMargin`

### 8.2 計算式

- `requiredClicks = targetCv / (cvr / 100)`
- `allowableCpc = testBudget / requiredClicks`
- `cpa = testBudget / targetCv`
- `monthlyRevenue = targetCv * price`
- `grossProfit = monthlyRevenue * grossMargin`

### 8.3 計算フロー

```mermaid
flowchart TD
  A[LLM output<br/>price margin target] --> B[user editable values]
  B --> C[CVR 3%]
  B --> D[CVR 5%]
  B --> E[CVR 10%]
  C --> F[economics table]
  D --> F
  E --> F
```

## 9. UI コンポーネント詳細

### 9.1 コンポーネント

- `HomeShell`
- `SessionProcessShell`
- `SessionResultShell`
- `StepCard`
- `ProcessStepPanel`
- `CompletedStepRail`
- `ResultSection`

### 9.2 表示原則

- process 画面は 1 STEP 1 主役
- 前後の文脈は細い rail で補助する
- result 画面は research memo の完成形として見せる
- 空状態を丁寧に作る
- 数値は視線が流れる位置に置く

## 10. 画面遷移詳細

```mermaid
flowchart LR
  A[Home] -->|new session| B[Process]
  A -->|resume| B
  B -->|all steps complete| C[Result]
  C -->|edit inputs again| B
```

## 11. current step 判定

```mermaid
flowchart TD
  A{theme exists?} -- no --> T1[Theme]
  A -- yes --> B{themeSuggestions exist?}
  B -- no --> T2[Related Themes]
  B -- yes --> C{queries exist?}
  C -- no --> T3[Queries]
  C -- yes --> D{evidence exists?}
  D -- no --> T4[Evidence]
  D -- yes --> E{structuredFindings exist?}
  E -- no --> T5[Findings]
  E -- yes --> F{scores exist?}
  F -- no --> T6[Scoring]
  F -- yes --> G{decision exists?}
  G -- no --> T7[Decision]
  G -- yes --> H{lpHypothesis exists?}
  H -- no --> T8[LP Hypothesis]
  H -- yes --> T9[Result]
```

## 12. エラーハンドリング

- Ollama 応答失敗時は route でメッセージを返す
- JSON 破損時は読み込みエラーを返す
- 前段未完了の STEP は実行させない
- 必須値欠如時は 400 を返す
