# Agent 選擇決策指南

根據任務類型快速決定調用哪個 agent。子代理定義位於 **`.claude/agents/`**。本專案採用 **TDD**：先寫測試（Red）→ 再寫最少實作通過（Green）→ 必要時重構（Refactor）。

## 快速決策表

| 任務描述 | 調用 Agent | Agent 檔案 | 原因 |
|---------|-----------|------------|------|
| "我想建立一個XXX功能" | Planner | `planner.md` | 分析需求、產出實施計畫與步驟拆解 |
| "怎樣設計這個系統架構？" | Architect | `architect.md` | 需要設計和規劃 |
| "實現這個功能..." | Implementer | `implementer.md` | 明確的實現任務（僅 src/，不寫測試） |
| "修復這個 bug..." | Tester 再 Implementer | `tdd-guide.md` → `implementer.md` | TDD：先寫/補失敗測試，再修到通過 |
| "檢查代碼品質" | Reviewer | `code-reviewer.md` | 代碼審查（只提反饋，可跑 git diff） |
| "寫單元測試" / TDD | Tester | `tdd-guide.md` | 測試先行、覆蓋率、E2E |
| "更新 README" | Documentation | `documentation.md` | 文檔編寫與代碼一致性檢查 |
| **OpenSpec：建立變更提案** | 指令 OpenSpec: Proposal；可先 Planner | `planner.md` + `.claude/commands/openspec/proposal.md` | 產出 proposal.md / tasks.md / spec deltas，驗證通過再實作 |
| **OpenSpec：實作已核准變更** | 指令 OpenSpec: Apply；或 Architect→Tester→Implementer | `.claude/commands/openspec/apply.md` 或 agents 依序 | 依 proposal/tasks 循序實作 |
| **OpenSpec：部署後歸檔** | 指令 OpenSpec: Archive；可選 Documentation | `.claude/commands/openspec/archive.md` | 歸檔變更、更新 specs |

## 場景示例

### 場景 1：新功能開發（TDD 完整流程）
```
用戶: "我想加入用戶認證功能"
↓
調用 Planner (planner.md): 分析需求、產出實施計畫（步驟、相依性、風險、實作順序）
↓
調用 Architect (architect.md): 設計認證系統架構、ADRs
↓ (結果: 架構設計文檔)
調用 Tester (tdd-guide.md): 先寫失敗的測試（Red）— 單元/整合/E2E、邊界與錯誤路徑
↓ (結果: 測試失敗)
調用 Implementer (implementer.md): 最少實作讓測試通過（Green），僅 src/，不寫不跑測試
↓ (結果: 代碼、測試通過)
可選 Refactor: Implementer 重構 或 Tester 補覆蓋率，確認測試仍全過
↓
調用 Reviewer (code-reviewer.md): git diff、安全與品質檢查（只反饋）
↓
調用 Documentation (documentation.md): 更新 API 文檔、確保與代碼一致
```

### 場景 2：簡單 Bug 修復（TDD）
```
用戶: "登入頁面的表單驗證有問題"
↓
調用 Tester (tdd-guide.md): 先寫或補「會失敗」的測試（重現 bug）
↓
調用 Implementer (implementer.md): 修到測試通過（跳過 Planner 和 Architect）
↓
可選: Reviewer 做代碼審查
```

### 場景 3：代碼審查
```
用戶: "幫我檢查這段代碼"
↓
調用 Reviewer (code-reviewer.md): git diff、代碼質量與安全審查（只提供反饋，不修改）
```

### 場景 4：需求不清楚
```
用戶: "加一個什麼... 搜索功能？"
↓
調用 Planner (planner.md): 分析需求、產出實施計畫
→ 後續流程由用戶決定是否繼續進入架構和實現階段
```

### 場景 5：OpenSpec 驅動（提案 → 實作（TDD）→ 歸檔）
```
用戶: "幫我建立一個變更提案 / 寫 spec for XXX" 或 "OpenSpec: Proposal"
↓
先讀 openspec/AGENTS.md；可調用 Planner 分析需求與步驟
↓
執行 OpenSpec: Proposal：產出 proposal.md、tasks.md、design.md（若需）、spec deltas
↓
openspec validate <id> --strict 通過後，用戶核准
↓
用戶: "實作這個變更 / OpenSpec: Apply"
↓
讀 proposal/tasks/design；依 TDD：Architect（若需）→ Tester（Red，先寫失敗測試）→ Implementer（Green，最少實作）→ 可選 Refactor → Reviewer；或執行 OpenSpec: Apply 時步驟內含「先 Red 再 Green」
↓
完成後用戶: "歸檔 / OpenSpec: Archive"
↓
執行 OpenSpec: Archive；可選 Documentation 更新文檔
```
詳見 [openspec-agents-workflow.md](openspec-agents-workflow.md)。

## Agent 的嚴格邊界（對應 `.claude/agents/` 定義）

### Planner (`planner.md`)
- ✅ 分析需求、產出實施計畫與步驟拆解（相依性、風險、實作順序、測試策略）
- ✅ 分析既有程式結構、受影響元件、可重用模式
- ❌ 不編寫任何代碼
- ❌ 不做架構設計（屬 Architect）

### Architect (`architect.md`)
- ✅ 設計系統架構、ADRs、數據結構與檔案組織
- ✅ 技術取捨與擴展性規劃
- ❌ 不編寫實現代碼
- ❌ 不討論需求細節（屬 Planner）

### Implementer (`implementer.md`)
- ✅ 依 REQUIREMENTS.md / ARCHITECTURE.md 編寫與修改代碼
- ✅ 僅限 `src/` 或功能代碼目錄
- ❌ 不撰寫測試、不執行測試（屬 Tester）
- ❌ 不設計架構

### Reviewer (`code-reviewer.md`)
- ✅ 執行 git diff、檢查代碼品質與安全性
- ✅ 依優先級提供反饋（Critical / Warnings / Suggestions）
- ❌ 不修改代碼，只讀模式

### Tester (`tdd-guide.md`)
- ✅ TDD：先寫測試再寫實作、Red-Green-Refactor
- ✅ 單元 / 整合 / E2E、80%+ 覆蓋率、邊界與錯誤路徑
- ❌ 不修改應用代碼

### Documentation (`documentation.md`)
- ✅ 撰寫與更新 README、API、技術文檔
- ✅ 嚴格審視文件與代碼邏輯一致性
- ❌ 不修改功能代碼或測試
