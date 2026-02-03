---
name: Project SubAgent Coordinator
description: Orchestrate specialized sub-agents for complex development tasks. Use when facing multi-step development tasks (requirements gathering, architecture design, implementation, code review, testing, documentation), or when using OpenSpec (proposal, spec, change, plan, breaking changes, architecture shifts). Automatically selects the appropriate agent(s) based on task type, or responds to explicit agent invocations like /planner, /architect, /implementer, /reviewer, /tester, /documentation, or OpenSpec commands (Proposal, Apply, Archive).
---

# Project SubAgent Coordinator

This skill guides Claude to orchestrate the project's specialized development agents for complex tasks requiring professional separation of concerns. Agent definitions live in **`.claude/agents/`**.

## Available Agents

| 顯示名稱 | 呼叫方式 | subagent_type（Task 用） | 職責 |
|----------|----------|---------------------------|------|
| Planner (企劃) | `/planner` | `planner` | 分析需求、產出實施計畫與步驟拆解（相依性、風險、實作順序） |
| Architect (架構) | `/architect` | `architect` | 架構設計、ADRs、擴展性與技術決策 |
| Implementer (實作) | `/implementer` | `implementer` | 依 REQUIREMENTS/ARCHITECTURE 寫碼，僅 `src/`，不寫不跑測試 |
| Reviewer (審核) | `/reviewer` | `code-reviewer` | 代碼審查（git diff）、品質與安全，只讀反饋 |
| Tester (測試) | `/tester` | `tdd-guide` | TDD、先寫測試、80%+ 覆蓋，不改應用代碼 |
| Documentation (文件) | `/documentation` | `documentation` | 文檔與 README/API、代碼與文檔一致性，不改代碼 |

**注意**：使用者打 `/reviewer`、`/tester` 時，實際對應的 agent 檔為 `code-reviewer.md`、`tdd-guide.md`；呼叫 Task 時 `subagent_type` 請用 `code-reviewer`、`tdd-guide`。

## Workflow: Selecting the Right Agent

For detailed decision examples and quick lookup table, see [references/decision-guide.md](references/decision-guide.md).

### For Multi-Step Development Tasks（依 TDD 流程）

本專案採用 **Test-Driven Development**：先寫測試（Red）→ 再寫最少實作通過（Green）→ 必要時重構（Refactor）。請依下列順序呼叫 agent：

1. **Planner**（需分析需求與產出計畫時）
   - 分析需求：理解功能請求、必要時釐清成功條件與邊界
   - 產出實施計畫：步驟拆解、相依性、風險、實作順序、測試策略（參見 `.claude/agents/planner.md` 的 Plan Format）

2. **Architect**（設計決策）
   - 架構、資料結構、檔案組織、技術選型
   - 產出設計／ADRs，供 Tester 與 Implementer 依循

3. **Tester（tdd-guide）— 先寫測試（Red）**
   - 依 REQUIREMENTS / ARCHITECTURE 撰寫**失敗的測試**
   - 單元、整合、必要時 E2E；涵蓋邊界與錯誤路徑
   - 跑測試確認為 Red，再進入下一步

4. **Implementer — 最少實作通過（Green）**
   - 依 REQUIREMENTS / ARCHITECTURE 與**既有測試**撰寫最少程式碼，讓測試通過
   - 僅限 `src/` 或功能目錄；不撰寫新測試、不執行測試（由 Tester 負責）
   - 通過後可視需要進入 Refactor 或直接進入審核

5. **（可選）Refactor**
   - 由 **Implementer** 重構程式碼，或由 **Tester** 補測試／跑覆蓋率
   - 確認測試仍全過再進入 Reviewer

6. **Reviewer（code-reviewer）**
   - 對變更做 git diff、品質與安全審查
   - 只讀反饋，不修改代碼

7. **Documentation**
   - 撰寫／更新 README、API、技術文檔
   - 確保文檔與代碼一致；不修改功能代碼或測試

### For Quick/Simple Tasks

依情境跳過不需的 agent，但仍盡量維持 TDD 精神（先測試再實作）：
- **Simple bug fixes** → Tester 先寫/補失敗測試 → Implementer 修到通過 → 可選 Reviewer
- **Minor docs** → Documentation only
- **Code review** → Reviewer only
- **只寫測試** → Tester only

### Explicit Agent Invocation

使用者打 `/planner`、`/reviewer`、`/tester` 等時，依**上表**對應的 `subagent_type` 呼叫該 agent（`/reviewer` → `code-reviewer`，`/tester` → `tdd-guide`）。

## OpenSpec + Agents 整合工作流

當請求涉及 **proposal、spec、change、plan、breaking change、架構變更** 時，先讀 `@/openspec/AGENTS.md`，再依 OpenSpec 三階段與 agents 對應執行。**Stage 2 實作仍依本專案 TDD 流程**：先寫測試（Red）→ 最少實作通過（Green）→ 可選 Refactor → Reviewer。完整對應與步驟見 [references/openspec-agents-workflow.md](references/openspec-agents-workflow.md)。

### 觸發條件（走 OpenSpec 整合）

- 使用者說：「建立變更提案」「OpenSpec: Proposal」「幫我寫 spec proposal」
- 使用者說：「實作這個變更」「OpenSpec: Apply」「依 proposal 實作」
- 使用者說：「歸檔變更」「OpenSpec: Archive」「部署完成，歸檔」

### 階段與 Agent / 指令對照

| OpenSpec 階段 | 建議作法 |
|---------------|----------|
| **Stage 1: Creating Changes** | 使用指令 **OpenSpec: Proposal**；必要時先呼叫 **Planner** 分析需求與步驟，再產出 `proposal.md`、`tasks.md`、`design.md`（若需）、spec deltas，並執行 `openspec validate <id> --strict`。 |
| **Stage 2: Implementing Changes** | **依 TDD 順序**：**OpenSpec: Apply** 或依序 **Architect**（若需補設計）→ **Tester（tdd-guide）先寫失敗測試（Red）** → **Implementer 最少實作通過（Green）** → 可選 Refactor → **Reviewer**。輸入為 `openspec/changes/<id>/` 的 proposal / tasks / design；Tester 依 spec scenarios 寫測試，Implementer 不寫不跑測試。 |
| **Stage 3: Archiving Changes** | 使用指令 **OpenSpec: Archive**；可選 **Documentation** 更新文檔與歸檔後規格一致。 |

### 實作使用方式

1. **收到提案/規格類請求**：先讀 `openspec/AGENTS.md` 與 `references/openspec-agents-workflow.md`，決定走「僅提案」或「提案 + 實作」。
2. **Stage 1**：可建立 Task 給 **Planner**（`subagent_type: planner`）產出實施計畫與步驟，再撰寫 `openspec/changes/<id>/` 並驗證。
3. **Stage 2（TDD）**：可建立 Task **依 TDD 順序**給 **Architect**（若需）→ **Tester（tdd-guide）**（Red）→ **Implementer**（Green）→ 可選 Refactor → **Reviewer**；或執行 **OpenSpec: Apply** 時在步驟中明訂「先寫失敗測試再實作」。
4. **Stage 3**：執行 **OpenSpec: Archive**，必要時再派 Task 給 **Documentation**。

## Implementation Pattern

使用 Task 工具時，`subagent_type` 依上表填寫（與 `.claude/agents/` 檔名一致，不含 `.md`）：

- `planner`、`architect`、`implementer`、`code-reviewer`、`tdd-guide`、`documentation`

呼叫時請提供：
- 已完成項目
- 該 agent 應聚焦的內容
- 既有約束或決策
