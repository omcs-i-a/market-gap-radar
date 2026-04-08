import { EvidenceItem, StructuredFinding } from "@/types/research-session";

export function buildThemePrompt(theme: string, historicalThemes: string[], note?: string) {
  return `
現在の研究テーマ: ${theme}
${note ? `補足メモ:\n${note}\n` : ""}

過去テーマ:
${historicalThemes.map((item) => `- ${item}`).join("\n")}

次の JSON だけを返してください。
{
  "suggestions": [
    { "label": "string", "category": "related|adjacent|pain-focused|segment-specific", "reason": "string" }
  ]
}

ルール:
- 日本語
- 6件返す
- label は次に掘るための短い調査ワードか切り口にする
- 1件あたり 3語以内を目安にする
- 補足メモがあれば、その観点や避けたい方向を反映する
- 実在する痛みが見えやすいテーマだけに絞る
- トレンドやニュース寄りの広いテーマにしない
`.trim();
}

export function buildHomeThemesPrompt(
  selectedCategory: string,
  historicalThemes: string[],
  currentThemes: string[],
  currentCategories: string[],
) {
  return `
入口カテゴリ: ${selectedCategory}

過去のテーマ:
${historicalThemes.map((item) => `- ${item}`).join("\n")}

現在の入口候補:
${currentThemes.map((item) => `- ${item}`).join("\n")}

現在のカテゴリ候補:
${currentCategories.map((item) => `- ${item}`).join("\n")}

次の JSON だけを返してください。
{
  "themes": ["string"],
  "suggestedCategory": "string"
}

ルール:
- 日本語
- 6件返す
- 6件は入口カテゴリに沿ったものにする
- 今日の入口として選びやすいテーマにする
- 文字数は 5 から 12 文字程度にする
- 粒度は「プロジェクト管理」「副業関連」「音楽関連」に近づける
- ホームでは広めの入口を出し、具体化は次の STEP に任せる
- 一文の説明にしない
- 句点、読点、かぎ括弧を使わない
- 大分類すぎず、狭すぎない入口テーマにする
- トレンド、ニュース、相場観、一般論に寄せない
- 個人や小規模事業者の反復する不満につながりやすい領域を優先する
- 既存テーマと少し角度を変えつつ、次の STEP で切り口を広げやすいものを優先
- 6件は似たカテゴリに寄せず、視点を散らす
- 6件はできるだけ別の対象者にする
- 6件はできるだけ別の作業シーンにする
- 6件はできるだけ別の痛みの種類にする
- 選んだカテゴリの中で視点を散らす
- 視点の例:
  - 管理や記録
  - 副業や収益化
  - 制作や発信
  - 学習やスキル習得
  - 健康や習慣化
  - お金や意思決定
- 同じ接頭語の並びを避ける
- 現在の入口候補と完全一致する語は避ける
- 前回と同じ並びをそのまま返さない
- 少なくとも 3件は今の入口候補にない新しい観点にする
- suggestedCategory は次に並べると良い近接カテゴリを 1つ返す
- suggestedCategory は現在のカテゴリ候補と完全一致しなくてよいが、広すぎる語は避ける
- 悪い例:
  - 小規模事業者の請求管理
  - 小規模事業者の入金確認
  - 小規模事業者の経費処理
- 良い例:
  - プロジェクト管理
  - 副業関連
  - 音楽関連
`.trim();
}

export function buildQueryPrompt(theme: string, selectedSuggestion: string, queryNote?: string) {
  return `
テーマ: ${theme}
選んだ方向: ${selectedSuggestion}
${queryNote ? `補足メモ:\n${queryNote}\n` : ""}

次の JSON だけを返してください。
{
  "queries": [
    {
      "platform": "google|x",
      "text": "string",
      "supportTerms": ["string"],
      "searchTactic": "string",
      "intent": "string",
      "reason": "string"
    }
  ]
}

ルール:
- 日本語
- 6件返す
- Google 向け 3件、X 向け 3件
- 検索文はそのまま使える形にする
- text にはテーマか選んだ方向に含まれる語を必ず 1 つ以上入れる
- テーマ外の業務名や別ドメインの具体例を持ち込まない
- 市場の穴探しが目的であり、情報収集やニュース要約向けの広い検索は出さない
- complaint, frustration, workaround が見える表現を優先
- supportTerms には追加で試すと良い単語を 2 から 4 個入れる
- searchTactic には媒体ごとの調べ方を書く
- Google なら "完全一致", OR, -除外, site:, intitle:, inurl:, 比較, 代替, review を活用する
- X なら min_faves:, min_retweets:, lang:ja, -求人, -広告, -PR を活用する
- Google は構造を見るための検索にする
- X は生の不満と共感の強さを拾うための検索にする
- X の痛み語は 面倒, だるい, 困る, つらい, 使いにくい, めんどくさい, 助けて, 無理, 詰んだ などを優先
- Google の探索語は 代替, vs, 比較, 不便, 使いにくい, alternatives, review を優先
- 6件のうち少なくとも 2件は workaround や乗り換えの気配が見える検索にする
- text は実務でそのまま打てる一行にする
- 具体例をそのまま流用しない
- 生成する検索文は、必ず今回のテーマと選んだ方向に引き寄せる
- たとえばテーマが 収益化の仕組み作り なら、請求書管理や経費精算のような別テーマを出さない
- searchTactic では次を短く説明する
  - 何を見る検索か
  - どの演算子が効いているか
  - 次に広げるなら何を見るか
- supportTerms には次のような派生語を入れる
  - 感情語: 面倒, つらい, 手間, イライラ
  - 比較語: 代替, 乗り換え, 比較, vs
  - 解決語: どうすれば, 解決方法, 自動化
- Googleトレンドを直接追うのではなく、関連クエリから派生語を拾って X や Google に流し直す発想で考える
- 選んだ方向だけを前提にして検索文を作る
- 選んでいない関連テーマは混ぜない
- 補足メモがあれば、その観点や避けたい検索を反映する
`.trim();
}

export function buildFindingsPrompt(theme: string, evidence: EvidenceItem[]) {
  return `
テーマ: ${theme}

証拠:
${evidence
  .map(
    (item) =>
      `- [${item.sourceType}] ${item.quote} / author=${item.author || "unknown"} / notes=${item.notes || "none"}`,
  )
  .join("\n")}

次の JSON だけを返してください。
{
  "findings": [
    {
      "problem": "string",
      "what": "string",
      "where": "string",
      "why": "string",
      "currentWorkaround": "string",
      "affectedUser": "string",
      "painSummary": "string",
      "evidenceIndexes": [0]
    }
  ]
}

ルール:
- 日本語
- 3件まで
- 同じ痛みをまとめる
- what は何が不満かを短く言い切る
- where はどの行動や場面で詰まるかを書く
- why はなぜその痛みが発生するかを構造で書く
- workaround は現状のしのぎ方に限定
`.trim();
}

export function buildScoringPrompt(theme: string, findings: StructuredFinding[], evidenceCount: number) {
  return `
テーマ: ${theme}
証拠数: ${evidenceCount}

問題整理:
${findings
  .map(
    (item, index) =>
      `${index + 1}. problem=${item.problem} / user=${item.affectedUser} / pain=${item.painSummary} / workaround=${item.currentWorkaround}`,
  )
  .join("\n")}

次の JSON だけを返してください。
{
  "pain": 1,
  "painIntensity": 1,
  "frequency": 1,
  "underserved": 1,
  "willingnessToPay": 1,
  "rationale": "string",
  "painReason": "string",
  "frequencyReason": "string",
  "underservedReason": "string",
  "willingnessToPayReason": "string",
  "repeatedSignals": 1
}

ルール:
- 数値は 1 から 10
- 根拠は論理的に短く書く
- pain と painIntensity は同じ値を返す
- painReason には なぜ痛みがその強さかを書く
- frequencyReason には なぜ頻度がその値かを書く
- underservedReason には 既存手段で十分満たされていない理由を書く
- willingnessToPayReason には なぜ支払い意欲がその値かを書く
- repeatedSignals は evidence 内で同種の痛みが重なっている数を返す
`.trim();
}

export function buildLpPrompt(theme: string, findings: StructuredFinding[], scoreRationale: string) {
  return `
テーマ: ${theme}
問題整理:
${findings.map((item) => `- ${item.problem} / ${item.affectedUser} / ${item.painSummary}`).join("\n")}

スコア根拠:
${scoreRationale}

次の JSON だけを返してください。
{
  "assumedTargetUser": "string",
  "painSummary": "string",
  "valueProposition": "string",
  "heroCopy": "string",
  "assumedPrice": 0,
  "assumedGrossMargin": 0.0
}

ルール:
- 日本語
- heroCopy は LP の見出しとして短く強く書く
- assumedGrossMargin は 0.0 から 1.0 の比率で返す
`.trim();
}
