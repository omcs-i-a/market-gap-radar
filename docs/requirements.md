# market-gap-radar 要件定義

## 1. 目的

`market-gap-radar` は、実在する痛みの反復を手動で観察し、市場機会に変換するための Next.js Web アプリである。

このプロダクトは次を目的にしない。

- トレンド分析
- ニュース要約
- ダッシュボード化
- 検索ボリュームだけの意思決定

このプロダクトが扱うのは次のような機会である。

- 繰り返し発生する不満
- 強い痛み
- 発生頻度の高さ
- 弱い代替手段
- 支払い意欲

## 2. 利用シナリオ

ユーザーは毎日 1 回、1 つの research session を開始し、次の流れで市場機会を判断する。

1. テーマを選ぶ
2. 関連テーマを出す
3. 検索クエリを提案する
4. 証拠を集める
5. 問題を構造化する
6. スコアリングする
7. GO / NO-GO を出す
8. LP 仮説を作る

## 3. 必須要件

### 3.1 機能要件

- 単一の session state を中心に workflow を進める
- 各 STEP は前の STEP の結果を読み、結果を追記する
- session は必ず JSON ファイルで保存する
- 保存先は `data/sessions/{sessionId}.json`
- 保存済み session を後から確認できる
- 過去テーマは保存済み session の再利用と seed テーマから供給する
- Ollama は Route Handler 経由でのみ利用する
- テーマ生成、クエリ生成、問題構造化、スコア一次評価、LP 仮説生成に LLM を使う
- GO / NO-GO は固定ルールで判定する
- LP 仮説では簡易事業試算まで出す

### 3.2 非機能要件

- UI は日本語
- コードは英語
- manual-first
- 過剰な自動化をしない
- デザインは静かで洗練され、余白と階層を重視する
- クライアントから Ollama を直接呼ばない
- 将来 DB に移行しやすいように保存構造を単純に保つ

## 4. 固定仕様

### 4.1 GO 判定

次の条件をすべて満たした場合のみ `GO` とする。

- `opportunityScore >= 7.0`
- `pain >= 7`
- `frequency >= 6`
- `willingnessToPay >= 6`

### 4.2 Opportunity Score

`opportunityScore = 0.4 * pain + 0.3 * frequency + 0.3 * willingnessToPay`

### 4.3 初期 seed テーマ

- 小規模事業者の経理・請求
- 個人クリエイターの制作フロー
- 個人投資家の情報整理

### 4.4 Evidence Source Type

- `forum`
- `x`
- `blog`
- `news`
- `review`
- `video`
- `other`

### 4.5 Evidence Date Fields

- `discoveredAt`
- `publishedAt`

### 4.6 LP 試算

基準は月間目標 CV 数ベースとする。

固定初期値:

- `targetCv = 30`
- `cvrScenarios = [3, 5, 10]`
- `testBudget = 10000`

LLM が出すもの:

- 想定価格
- 想定粗利率
- 想定ターゲット

システムが計算するもの:

- 必要クリック数
- 許容 CPC
- CPA
- 月商
- 粗利

価格と粗利率はユーザーが後から修正できる。

## 5. システム境界

- Frontend: Next.js App Router
- Server API: Route Handlers
- LLM: Ollama (`http://localhost:11434`, model `gemma4:e2b`)
- Persistence: local JSON files

```mermaid
flowchart LR
  U[ユーザー] --> UI[Next.js UI]
  UI --> API[Route Handlers]
  API --> FS[data/sessions/*.json]
  API --> OLLAMA[Ollama API<br/>gemma4:e2b]
```

## 6. session state 方針

1 つの research session は単一 JSON で表現する。

各 STEP は前段の出力を読み、session に追記して保存する。

```mermaid
flowchart TD
  A[theme] --> B[queries]
  B --> C[evidence]
  C --> D[structuredFindings]
  D --> E[scores]
  E --> F[decision]
  F --> G[lpHypothesis]
```

## 7. 受け入れ条件

- 新規 session を作成すると `data/sessions/{sessionId}.json` が生成される
- 保存済み session を再表示できる
- theme から query まで前段依存で進行できる
- evidence を手入力し保存できる
- scoring に固定式と fixed threshold が適用される
- LP 仮説で CVR 別の試算が出る
