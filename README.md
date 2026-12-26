# Flora Study — Flora Quest 🌸

專為 7 歲小一女生（Flora）設計的 iPad 觸控學習網頁遊戲，透過 `content/weekly_levels.json` 動態產生英文 Phonics 與數學邏輯關卡。

## 核心教學規則

1. **iPad 觸控友善**：支援 iPad Safari 加入主畫面全螢幕（`apple-mobile-web-app-capable`、`mobile-web-app-capable`），所有按鈕與字母磚塊觸控尺寸皆 ≥ 52px（符合 ≥ 48px 規範）。
2. **英文模式（100% 全英文 Phonics 聽音拼字）**：
   - 進入英文關卡後，全介面與所有提示皆切換為英文。
   - 支援標準發音（Listen to Word）、慢速拆音（Slow Phonics）與分段音節按鈕（自動拆解 CVC、子音群如 `st/tr/sn/cr/bl`、`qu`、`ck`、`ll`）。
   - **禁止直接給完整單字提示**：答錯時僅給予 Phonics 聽音引導，不洩漏完整拼字。
3. **數學邏輯模式（親子共學思考）**：
   - **禁止提供「直接公布答案」按鈕**（嚴格遵守 `allow_answer_reveal: false`）。
   - 答錯時自動亮顯題目關鍵字，並提供 **🖍️ 圈關鍵字**、**🎨 畫圖提示**、**🧩 拆解提示**（直接讀取 JSON 的 `hint_steps`）、**👨‍👩‍👧 家長共學小提醒**，以及手指觸控的 **✏️ 小小思考畫板**。
   - 支援在 JSON 省略 `answer`（系統內建常見小一題型判斷，若為全新自訂題型則自動切換為家長共學確認按鈕）或自行加上選填 `"answer": 8`。
4. **錯題追蹤與優先複習**：
   - 答錯的題目 ID（例如 `E01-bug`、`M01`）會自動存入 `localStorage`（key: `flora_quest_error_log_v1`）。
   - 錯題會優先排入 **🎯 錯題複習特訓** 關卡，並支援點擊「錯題本 → 匯出 `error_log.json`」。

## `content/manifest.json` 與子資料夾多週教材

- 專案預設會讀取 `content/manifest.json` 載入所有 JSON 關卡包（含 `content/weekly_levels.json` 與 `content/myview1/*.json`），首頁上方可直接點選切換不同日期／週次教材，並支援跨週錯題統一追蹤。
- 若未來將新 JSON 放入子資料夾（如 `content/myview1/`），可將路徑加入 `content/manifest.json`，或直接於首頁點擊 **「📂 匯入新 JSON」** 即時載入遊玩。

## `content/weekly_levels.json` 格式

```json
{
  "week": "2026-W52",
  "student": "Flora",
  "english_phonics": [
    {
      "unit": "E01: Making a Map",
      "words": ["bug", "hug", "tug", "dug", "will", "bit", "quit", "quill"],
      "story_prompt": "Listen to the sound and spell the word to help the explorer finish the map."
    }
  ],
  "math_logic": [
    {
      "id": "M01",
      "question": "小福去買貼紙，排隊時她的前面有 3 個人，後面有 4 個人。請問這一排總共有幾個人？",
      "keywords": ["前面有 3 個人", "後面有 4 個人", "總共有幾個人"],
      "hint_steps": [
        "先在紙上畫一個圓圈代表「小福自己」。",
        "在小福的左邊畫 3 個圈，右邊畫 4 個圈。",
        "從頭到尾數一遍，別忘了把「小福自己」也算進去喔！"
      ],
      "allow_answer_reveal": false
    }
  ]
}
```
