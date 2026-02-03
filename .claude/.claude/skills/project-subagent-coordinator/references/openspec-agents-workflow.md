# OpenSpec + Agents 整合工作流

本文件說明如何將 **OpenSpec 三階段工作流**（Proposal → Implement → Archive）與 **`.claude/agents/`** 的專案子代理（Planner、Architect、Tester、Implementer、Reviewer、Documentation）合併使用。**Stage 2 實作一律依本專案 TDD**：先寫失敗測試（Red）→ 最少實作通過（Green）→ 可選 Refactor → Reviewer。

## 對應關係總覽

| OpenSpec 階段 | 主要產物 | 建議使用的 Agent / 指令 | 說明 |
|---------------|----------|------------------------|------|
| **Stage 1: Creating Changes** | proposal.md, tasks.md, design.md, spec deltas | **Planner** + 指令 `OpenSpec: Proposal` | 需求分析、規格拆解、變更提案與驗證 |
| **Stage 2: Implementing Changes** | 依 tasks.md **TDD**：先測試再實作 | **Architect**（若需）→ **Tester（Red）** → **Implementer（Green）** → 可選 Refactor → **Reviewer**；或指令 `OpenSpec: Apply`（步驟內含 TDD） | 與一般流程相同：先 Tester 寫失敗測試，再 Implementer 最少實作，不寫不跑測試 |
| **Stage 3: Archiving Changes** | 歸檔、更新 specs | 指令 `OpenSpec: Archive`；可選 **Documentation** | 部署後歸檔變更、更新規格與文檔 |

## 何時走 OpenSpec + Agents 整合流程

- 使用者提到：**proposal、spec、change、plan**，或要做 **breaking change、架構變更、大規模效能/安全** 時。
- 根目錄 `AGENTS.md` 已要求：此類請求須先讀 `@/openspec/AGENTS.md`，再決定是「只寫提案」還是「提案 + 實作」。

**不走的狀況**：單純 bug 修復、錯字、依賴更新、小範圍設定變更 → 可直接走一般 TDD 流程（Tester → Implementer，可選 Planner/Architect）。

## Stage 1：Creating Changes（提案）

**目標**：產出通過 `openspec validate <id> --strict` 的變更提案。

1. **先讀** `openspec/AGENTS.md`、`openspec/project.md`，執行 `openspec list`、`openspec list --specs`。
2. **選擇 Agent**：
   - **Planner**：負責需求分析、步驟拆解、相依性與風險；產出可對應到「實施計畫」。
   - **協同方式**：由 Coordinator 或使用者觸發 **指令 `OpenSpec: Proposal`**，並在 context 中帶入 `openspec/AGENTS.md`；Planner 產出的「步驟、架構影響」可作為撰寫 `proposal.md`、`tasks.md`、`design.md`（若需要）與 spec deltas 的依據。
3. **實際產出**（可由主 Agent 或 Planner 產出後由主 Agent 落檔）：
   - `openspec/changes/<change-id>/proposal.md`
   - `openspec/changes/<change-id>/tasks.md`
   - 若跨系統或需技術取捨：`openspec/changes/<change-id>/design.md`
   - `openspec/changes/<change-id>/specs/<capability>/spec.md`（ADDED/MODIFIED/REMOVED）
4. **驗證**：`openspec validate <change-id> --strict`，通過後再進入實作。

**觸發範例**：「幫我建立一個變更提案」「OpenSpec: Proposal」「建立 spec proposal for XXX」。

## Stage 2：Implementing Changes（實作）— 依 TDD

**目標**：依 `proposal.md`、`design.md`（若有）、`tasks.md` 循序完成實作，並保持 tasks 勾選與實際狀態一致。**本階段與一般開發相同，一律走 TDD**：先 Red（Tester）再 Green（Implementer），再可選 Refactor、Reviewer。

1. **先讀** `openspec/changes/<id>/proposal.md`、`design.md`（若有）、`tasks.md`。
2. **Agent 順序（TDD）**：與「For Multi-Step Development Tasks」一致，輸入改為 OpenSpec 提案：
   - **Architect**（若 design.md 尚未足夠或需補 ADR）：產出架構決策與設計，供 Tester/Implementer 依循。
   - **Tester (tdd-guide) — 先寫測試（Red）**：依 REQUIREMENTS / 提案中的 scenarios 撰寫**失敗的測試**，跑測試確認為 Red 再進入下一步。
   - **Implementer — 最少實作通過（Green）**：依 tasks.md 與**既有測試**撰寫最少程式碼讓測試通過，僅 `src/`，不撰寫新測試、不執行測試（由 Tester 負責）。
   - **可選 Refactor**：由 Implementer 重構或 Tester 補覆蓋率，確認測試仍全過。
   - **Reviewer (code-reviewer)**：代碼審查，只讀反饋。
3. **或使用指令**：執行 **`OpenSpec: Apply`** 時，在步驟中明訂「先寫失敗測試（Red）再實作（Green）」；若任務複雜，由 Coordinator 拆成 Task 依序給 Architect → Tester → Implementer。
4. **同步**：每完成 tasks.md 中的項目，將對應項目標為 `- [x]`。

**觸發範例**：「實作 OpenSpec 變更 XXX」「OpenSpec: Apply」「依 proposal 實作 add-YYY」。

## Stage 3：Archiving Changes（歸檔）

**目標**：部署後將 `changes/<id>/` 歸檔、更新 `specs/`，並保持 `openspec validate --strict` 通過。

1. **使用指令**：**`OpenSpec: Archive`**（見 `.claude/commands/openspec/archive.md`）。
2. **可選**：若需更新對外文檔，可再呼叫 **Documentation** agent，確保 README/API 與歸檔後規格一致。

**觸發範例**：「歸檔變更 add-XXX」「OpenSpec: Archive」「部署完成，請歸檔 YYY」。

## 與既有 TDD 流程的關係

- **一般功能開發**（無 OpenSpec）：Planner → Architect → **Tester（Red）** → **Implementer（Green）** → 可選 Refactor → Reviewer → Documentation（見 [decision-guide.md](decision-guide.md)）。
- **OpenSpec 驅動開發**：  
  - 先 **Stage 1**（Proposal），必要時用 **Planner** 協助分析與步驟；  
  - 再 **Stage 2**（Apply），**同樣依 TDD**：Architect（若需）→ **Tester（Red）** → **Implementer（Green）** → 可選 Refactor → Reviewer；  
  - 最後 **Stage 3**（Archive），用 **OpenSpec: Archive**，可選 Documentation。

兩者可以並存：無論是否走 OpenSpec，**Stage 2 實作都依 TDD**（先寫失敗測試再最少實作）。若使用者只說「幫我規劃/實作某功能」而不提 spec，走一般 TDD + agents；若提到 proposal/spec/change/plan 或 breaking/架構，則走 OpenSpec + agents 整合流程，Stage 2 仍維持 TDD。

## 指令與檔案對照

| 用途 | 指令 | 參考檔案 |
|------|------|----------|
| 建立並驗證提案 | OpenSpec: Proposal | `.claude/commands/openspec/proposal.md` |
| 依提案實作並同步 tasks | OpenSpec: Apply | `.claude/commands/openspec/apply.md` |
| 部署後歸檔變更 | OpenSpec: Archive | `.claude/commands/openspec/archive.md` |
| OpenSpec 慣例與格式 | — | `openspec/AGENTS.md` |

## 實作使用方式（Coordinator 指引）

1. **收到請求時**：若關鍵字含 proposal / spec / change / plan / breaking / 架構變更，先讀 `@/openspec/AGENTS.md` 與本文件。
2. **Stage 1**：可建立 Task 給 **Planner**（subagent_type: `planner`），目標為「分析需求並產出實施計畫；若為 OpenSpec 提案，產出內容需可轉成 proposal.md / tasks.md / spec deltas」；再由主 Agent 或同一 session 撰寫 `openspec/changes/<id>/` 並執行 `openspec validate <id> --strict`。
3. **Stage 2（TDD）**：可建立 Task **依 TDD 順序**給 **Architect**（若需）→ **Tester（tdd-guide）**（先寫失敗測試、Red）→ **Implementer**（最少實作、Green）→ 可選 Refactor → **Reviewer**；或執行 **OpenSpec: Apply** 時在步驟中明訂「先寫失敗測試再實作」，與一般 TDD 流程一致。
4. **Stage 3**：執行 **OpenSpec: Archive**，必要時再派 Task 給 **Documentation**。

這樣即可在 **project-subagent-coordinator** 中統一使用 OpenSpec 工作流與現有 agents，且 **Stage 2 始終維持 TDD**。
