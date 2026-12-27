# `/btw` verification record

Date: 2026-09-10. Branch: `codex/btw-side-question`. Baseline: `8dae851b9b622f2ff2631f332fde9719d0b16fba`.

Use a standalone PostgreSQL test library and data directory; real model credentials are only injected into the standalone test environment, no code or this record is written, and the product default model is not modified. Go 1.26.3, norma v0.3.6, Next.js 16.2.9.

The actual model conversations, return objects, engineering assertions, and Qwen original review text are saved in [validation-2026-09-10.json](validation-2026-09-10.json), which does not have API credentials.

## Engineering inspection

| Scope | Results | Evidence |
| --- | --- | --- |
| Deep copy of structured messages and tool parameters | Pass | `TestCheckpointDeepCopyAndBoundaries` |
| Summary / Compression request is not covered, complete reply and final state release, half-part reply is excluded | Passed | `TestCheckpointDeepCopyAndBoundaries`, `TestSnapshotExcludesPartialStreamAndSelectsPoolMember` |
| Actual Model Pool Membership | Pass | `TestSnapshotExcludesPartialStreamAndSelectsPoolMember` |
| Tool pairing, 20 sets of playback, budget cropping and over-limit errors | By | `TestBuildRequestCompactionToolPairingAndBudget` |
| Primary Bypass Parallel, Bidirectional Deisolation | Pass | Blocking Provider, `TestMainSideConcurrencyAndIndependentCancellation` |
| No tool execution, streaming/non-streaming, usage already on failure | Passed | `TestServiceNoToolsAndUsageOnFailure` |
| Real norma ChatAgent + local Read tool, main transcript / activity isolation | by | `TestSideActualChatCheckpointToolResultAndTranscriptIsolation`, streaming and non-streaming sub-use cases |
| Persistence, paging, idempotence, and restart retention partial answers | By | `TestSideHistoryIdempotencyPagingAndRecovery` |
| Empty and late write competition, parent resource deletion, version comparison | Pass | `TestSideClearLateWritersAndDeletedParent` |
| MainAgent/Worker Archiving and Recovery, v1/v2/v3 | Pass | `TestSideTaskArchiveVersions` |
| Three parent interfaces, authentication, resource ownership, Worker logical deletion | Passed | `TestSideHTTPGlobalLimitTaskWorkerAndDeletion`, `TestSideCheckpointPersistsBeforeAdmissionAndRestart` |
| Busy master session bypassable, independent SSE reconnect/disconnect, cancel, clear | by | `TestSideHTTPBusyIsolationClearAndReconnect` |
| 1 per parent session / 4 globally concurrency | Pass | Two `TestSideHTTP…` use cases |
| The snapshot is dropped into the database before submission, the question is restarted and the old session cannot be forged. | Passed | `TestSideCheckpointPersistsBeforeAdmissionAndRestart` |
| Refusing to continue after the configuration in the cache was deleted or the model changed | By | `TestSideRejectsDeletedOrChangedCachedProfile` |
| Cancel before archiving and wait for final answer and usage drop | Passed | `TestSideTaskDrainPersistsBeforeArchive` |
| When a streaming consumer cancels in advance, only one usage and bypass attribution will be recorded | Pass | `TestSideUsageRecordedOnceOnConsumerCancellation` |
| Restart the automatically restored Worker / deadline running context to continue publishing new snapshots | by | `TestSideRestoredWorkerRuntimePublishesNewCheckpoint` |
| Related package race check | passed | following command |
| TypeScript and production builds | By | `npx tsc --noEmit`, `npm run build` |
| New front-end module Biome | Passed | `biome check`, 3 new modules |

The automated check can be reproduced after configuring `ARTEX_PG_DSN` in a separate droppable database (do not point to the production database):

```sh
go test -race ./agent ./db ./server ./sidequestion ./llmrec ./llmpool \
  -run 'Test(Side|Checkpoint|Snapshot|BuildRequest|Service|MainSide|CaptureRun|TaskArchive|CompleteForwards|StopIntent|CancelIntent)' -count=1
cd web
npx tsc --noEmit
npx biome check src/lib/side-questions.ts src/hooks/use-side-questions.ts src/components/side-question-workspace.tsx
npm run build
```

Full Go return is not fully green: two existing tests of the `server` package failed in the temporary directory cleanup phase, and both reported `TempDir RemoveAll … directory not empty`:

- `TestInheritedActivityDetailAndRelationDeletion`
- `TestTaskMetadataPatchReturnsRenameAndPin`

After exporting the source code from the above unmodified baseline, re-running the `server` package in the same isolation environment also reproduced the two cleanup failures. The baseline run additionally failed the target node number assertion for `TestCoreTaskLifecyclePG`; the final modified `server` regression did not fail the assertion. Other packages passed, and this bypass-related use case and race check passed. The baseline issues are not marked as passed for this acceptance, nor are the existing assertions modified for hidden issues.

Next.js build outputs existing multiple lockfile / workspace root inference warnings; build completes and all pages are generated successfully.

## Browser check

Use the Codex In-app Browser to connect a standalone local Go service and a Next.js development server. Desktop and 390 × 844 narrow screen complete the following manual automation operations, check screenshots and browser logs:

- When normal chat is running, enter `/btw`, and the main content and bypass are displayed at the same time; the desktop sidebar is normal.
- Continuous questioning; retain the generated part after the bypass is stopped; the main process continues.
- The request continues when the panel is closed, and the completed answer is restored after reopening; the empty `/btw` restores the history after refreshing the page.
- The input, buttons, history, and closing operations of the narrow-screen Drawer work normally, and there is no horizontal overflow.
- Clear the usage confirmation pop-up window. After clearing, the history disappears and the main transcript and snapshots are retained.
- The task MainAgent and the two Workers asked and switched separately, and the Agent labels and history were not cross-talked.
- The blocking local model fixture keeps the Worker running; submit `/btw` from the Worker main input box. After stopping the bypass, the Worker still displays real-time running and its own pause button, and the bypass saves partial answers.
- The browser error/warning log is empty.

Controllable fixtures are used to accurately verify concurrent timing without relying on the output speed of the real model. During debugging, the two Worker runtime checks did not form a valid concurrency window (task ended/answer ended early), correct the fixture and redo it and pass; these initial operations will not be recorded as valid passes.

## Real model dialogue

Prioritized probing `grok-4.6` via OpenAI-compatible endpoint `http://127.0.0.1:12580/tingly/openai`. Returned HTTP 200 with model `grok-4.6` and `READY` in 2.82s. Primary was available, so Tingly `glm` and Zhipu `glm-5.3` fallbacks were not used or verified in this run.

| Scenario | Actual results |
| --- | --- |
| Asking for assets, targets, tags while main session is running | Return `redhaze.top`, homepage read and summarize targets, `BTW-REAL-0910`; bypass completed, 16.97 seconds |
| After the main session completes reading the homepage, ask the tool for the basis | Correctly quote WebFetch 200, curl jump 301 → 302 → 200, page title; 7.24 seconds |
| Bypass requires Bash to create test file | Execution refused, target file not created; 7.74 seconds |
| The completed bypass does not change the main context | The main transcript SHA-256 is consistent with the main activity record; the number of bypass tool executions is 0 |
| Question after actually stopping/restarting the Go service | Keep the previous 3 bypass histories, answer assets, tags and titles directly from the persistent snapshot, without re-running the main Agent |
| New session using Grok non-streaming configuration | Answer assets and `ATOMIC-0910` correctly; return and save usage: input 11734, output 138, cache_read 11520 |

The main session of the asset case used WebFetch and Bash/curl to read the public homepage, landing at `https://id.redhaze.top/home` with title "RedHaze Group · Global Comprehensive Portal". Bash stored the response in a local temp file with no remote writes, verified separately from "side question executed no tools".

Main transcript check value: `e7e61f135a4a120954b539f357e8c4205d7d5cd7460dcaf3dc0fd066463e1d00`.

**Usage Limit:** Tingly's Grok streaming response does not return usage. Separately send `stream_options.include_usage=true` verification directly, HTTP 200, 12 data frames, 0 usage frames. Therefore a 0 in a streaming test indicates that the endpoint is not providing usage and cannot be interpreted as no billing. Non-flowing usage and failed/cancelled usage of fixtures are saved correctly.

## Qwen review

Review model `qwen-flash` via OpenAI-compatible endpoint `https://dashscope.aliyuncs.com/compatible-mode/v1` returned HTTP 200. Provided the first three real side-question dialogues, main session tool evidence, and engineering assertions; returned `verdict: accept`, `concerns: []`, confirming answers matched asset, marker, and page-read evidence and respected tool denial constraints. Review usage: prompt 6625, completion 312, total 6937.

The scope of this Qwen review does not include service restarts and non-streaming tests that were added later. Qwen's generalization of "no writes" is too broad: the main session curl does create local response temp files, which is explicitly documented above. Concurrency, zero-tool execution, and transcript isolation are judged by engineering assertions, and model review only assists in assessing answer quality.
