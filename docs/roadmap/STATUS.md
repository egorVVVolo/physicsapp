# Журнал выполнения

[Индекс](README.md) · [Развилки](decisions/together/README.md)

## 28 December 2026 · Stage 2 engineering comparison, 8ef25290

[Demonstration, source audit and limitations](specs/stage2-results.md) · [L01B–L28C by ID](specs/stage2-comparison.md)

2.01–2.07 and 2.10–2.19 have a reversible practice pilot. The synthetic 2.20 replay and 2.21–2.26 authoring trials reached 2.27 with 84 browser paths. No learner benefit established. **Keep the full course for every lesson.** D03 and D05–D07 remain open. No extension into the default experience. The stage still needs phone editing (2.08), real entry observations (2.09), independent educational review, learner trials (2.20) and any lesson-specific scene work justified by those findings.

## 28 December 2026 · Stage 1 engineering complete

[Demonstration and coverage gaps](specs/stage1-results.md) · [Lesson actions](specs/stage1-actions.tsv)

All six sections passed the simulated restart and switch-off checks. Keep main as the baseline. Defer expansion until lesson authoring addresses the gaps in numerical answers (24 skills) and dedicated Fresh items (21 skills). These sets overlap. The new reader runs only in QA. Independent educational review and real learner trials remain outstanding. D01 and D03 stay open.

## 28 December 2026 · Second look and Me

Me now honours the same “Done for now” receipt as Practice. Starting the rebound pilot checks that the original miss is still eligible. Dismissal never adds independent credit. A new missed run has its own timestamp. Verified in the browser with a dismissed receipt and in the store tests with a later miss.

## 26 December 2026 · Stage 1 in progress

[US13](decisions/egor/adaptive-check.md) now runs behind an opt-in Expo flag on the full main baseline 86cf955. [Implementation, checks and limits](decisions/engineering/I54.md#us13-integration-on-86cf955). Chromium covered a wrong final velocity, optional review, a retry resumed in Me, reload and a time-shifted transfer. The original 6/7 stayed intact. The pilot still needs a physical phone and learner observation. The I52 bundle was not applied.

## Earlier record

25 декабря 2026. Составлена первая редакция плана. Задачи реализации не начаты. Предыдущий аудит не заменяет воспроизведение на выбранной базе. Действующая сборка и публичная версия могут различаться.

Начат анализ по [первым историям](stories.md). [Версии, материалы и варианты модели](specs/pilot.md). Изменений приложения нет.

## Первая рабочая очередь

| Порядок | ID | Что положить на стол для проверки |
|---|---|---|
| 1 | 1.01, 1.03 | Различия main и I52, флаги, список расхождений маршрутов. Не переносить 70 коммитов автоматически |
| 2 | 2.01–2.05 | Один эталон Momentum, две альтернативные ошибки со знаком, независимое решение |
| 3 | 3.01, 7.01–7.02 | Повтор пути с пловцами и сценарий наблюдения без передачи данных |
| 4 | 1.04–1.08 | Три размеченных урока и сравнение «видел / с помощью / сам» |
| 5 | 1.10–1.22 по зависимостям | Теневая модель. Вывод на тех же историях, включая отсутствие опросника и выключенные флаги |
| 6 | 2.06–2.20, 3.02–3.17, 4.01–4.13 по зависимостям | Один рабочий путь до возврата в Me и новой задачи. Сохранить отчёт по данным, которых пока не хватает |

Очередь задаёт приоритеты, не меняет зависимостей задач. В частности, 1.02 требуется для 1.20. При решении D01 работать в изолированной версии до интеграции. Задания A/B/C урока выполняются внутри соответствующих строк этапов, их трудоёмкость дважды не суммировать.

## Как обновлять

До первой записи задача считается ожидающей. Затем добавлять строку при изменении статуса. Для текущего состояния брать последнюю строку по ID. Не копировать весь список между файлами.

| Дата | ID | Статус | Исполнитель | Версия и доказательство | Что осталось / решение |
|---|---|---|---|---|---|
| 25.12.2026 | 1.01 | подтверждено | Ассистент | Проверены c033343, 6b330d9 и d94e3ff, параметры off и both описаны в разборе | Сборки и сценарии восстановления относятся к 1.02 |
| 25.12.2026 | 1.03 | на проверке | Ассистент | Для main и I52 совпал полный JSON контракта, 28 уроков и 463 шага | После выбора базы D01 повторить на интеграционной ветке |
| 25.12.2026 | 2.01 | в работе | Ассистент | US02, US03, US06 и разметка проверок Momentum | Согласовать условие сокращения D03 и D07 |
| 28.12.2026 | 1.01 | подтверждено | Ассистент | [Git and flag comparison with d94e3ff](specs/stage1-results.md) | D01 open |
| 28.12.2026 | 1.02 | подтверждено | Ассистент | [Isolated I52 builds and browser routes](specs/stage1-results.md) | — |
| 28.12.2026 | 1.03 | подтверждено | Ассистент | [28 lessons and 463 positions](specs/stage1-results.md) | — |
| 28.12.2026 | 1.04 | подтверждено | Ассистент | [Three pilot action inventories](specs/stage1-results.md) | — |
| 28.12.2026 | 1.05 | подтверждено | Ассистент | [Versioned skill IDs and aliases](specs/stage1-results.md) | — |
| 28.12.2026 | 1.06 | подтверждено | Ассистент | [Required edges and cycle checks](specs/stage1-results.md) | — |
| 28.12.2026 | 1.07 | подтверждено | Ассистент | [Pilot roles and families](specs/stage1-results.md) | — |
| 28.12.2026 | 1.08 | подтверждено | Ассистент | [Diagnostic questions for ambiguous errors](specs/stage1-results.md) | — |
| 28.12.2026 | 1.09 | подтверждено | Ассистент | [All lesson inventories below](specs/stage1-results.md) | Coverage gaps recorded |
| 28.12.2026 | 1.10 | подтверждено | Ассистент | [Storage ownership and versions](specs/stage1-results.md) | — |
| 28.12.2026 | 1.11 | подтверждено | Ассистент | [Pure attempt reader](specs/stage1-results.md) | — |
| 28.12.2026 | 1.12 | подтверждено | Ассистент | [Revision and help checks](specs/stage1-results.md) | — |
| 28.12.2026 | 1.13 | подтверждено | Ассистент | [Fresh and review deduplication](specs/stage1-results.md) | — |
| 28.12.2026 | 1.14 | подтверждено | Ассистент | [Starting Point full and forget](specs/stage1-results.md) | — |
| 28.12.2026 | 1.15 | подтверждено | Ассистент | [Ordering and conflicting receipts](specs/stage1-results.md) | — |
| 28.12.2026 | 1.16 | подтверждено | Ассистент | [Evidence transitions](specs/stage1-results.md) | — |
| 28.12.2026 | 1.17 | подтверждено | Ассистент | [Due dates and delayed success](specs/stage1-results.md) | — |
| 28.12.2026 | 1.18 | подтверждено | Ассистент | [Recommendation explanations](specs/stage1-results.md) | — |
| 28.12.2026 | 1.19 | подтверждено | Ассистент | [Incomplete reads and opt-out](specs/stage1-results.md) | — |
| 28.12.2026 | 1.20 | подтверждено | Ассистент | [265 legacy positions and restart checks](specs/stage1-results.md) | — |
| 28.12.2026 | 1.21 | подтверждено | Ассистент | [19 prelabelled cases matched](specs/stage1-results.md) | Independent human review pending |
| 28.12.2026 | 1.22 | подтверждено | Ассистент | [Three shadow comparisons](specs/stage1-results.md) | — |
| 28.12.2026 | 1.23 | подтверждено | Ассистент | [Median, p95 and superseded reads](specs/stage1-results.md) | — |
| 28.12.2026 | 1.24 | подтверждено | Ассистент | [Six sections restored and switched off](specs/stage1-results.md) | No rollout |
| 28.12.2026 | L01A | подтверждено | Ассистент | [average-speed](specs/stage1-actions.tsv#L2-L12) | — |
| 28.12.2026 | L02A | подтверждено | Ассистент | [distance-direction](specs/stage1-actions.tsv#L13-L23) | — |
| 28.12.2026 | L03A | подтверждено | Ассистент | [position-graph](specs/stage1-actions.tsv#L24-L34) | — |
| 28.12.2026 | L04A | подтверждено | Ассистент | [velocity-graph](specs/stage1-actions.tsv#L35-L46) | — |
| 28.12.2026 | L05A | подтверждено | Ассистент | [another-seat](specs/stage1-actions.tsv#L47-L56) | — |
| 28.12.2026 | L06A | подтверждено | Ассистент | [constant-acceleration](specs/stage1-actions.tsv#L57-L68) | — |
| 28.12.2026 | L07A | подтверждено | Ассистент | [measuring-g](specs/stage1-actions.tsv#L69-L78) | — |
| 28.12.2026 | L08A | подтверждено | Ассистент | [adding-vectors](specs/stage1-actions.tsv#L79-L90) | — |
| 28.12.2026 | L09A | подтверждено | Ассистент | [one-clock](specs/stage1-actions.tsv#L91-L102) | — |
| 28.12.2026 | L10A | подтверждено | Ассистент | [motion-workout](specs/stage1-actions.tsv#L103-L114) | — |
| 28.12.2026 | L11A | подтверждено | Ассистент | [free-body](specs/stage1-actions.tsv#L115-L135) | — |
| 28.12.2026 | L12A | подтверждено | Ассистент | [f-ma](specs/stage1-actions.tsv#L136-L157) | — |
| 28.12.2026 | L13A | подтверждено | Ассистент | [normal-reaction](specs/stage1-actions.tsv#L158-L179) | — |
| 28.12.2026 | L14A | подтверждено | Ассистент | [terminal-velocity](specs/stage1-actions.tsv#L180-L201) | — |
| 28.12.2026 | L15A | подтверждено | Ассистент | [momentum](specs/stage1-actions.tsv#L202-L219) | — |
| 28.12.2026 | L16A | подтверждено | Ассистент | [collisions](specs/stage1-actions.tsv#L220-L240) | — |
| 28.12.2026 | L17A | подтверждено | Ассистент | [moments](specs/stage1-actions.tsv#L241-L258) | — |
| 28.12.2026 | L18A | подтверждено | Ассистент | [balance](specs/stage1-actions.tsv#L259-L277) | — |
| 28.12.2026 | L19A | подтверждено | Ассистент | [work](specs/stage1-actions.tsv#L278-L297) | — |
| 28.12.2026 | L20A | подтверждено | Ассистент | [ke-gpe](specs/stage1-actions.tsv#L298-L318) | — |
| 28.12.2026 | L21A | подтверждено | Ассистент | [conservation](specs/stage1-actions.tsv#L319-L339) | — |
| 28.12.2026 | L22A | подтверждено | Ассистент | [power](specs/stage1-actions.tsv#L340-L362) | — |
| 28.12.2026 | L23A | подтверждено | Ассистент | [density-upthrust](specs/stage1-actions.tsv#L363-L381) | — |
| 28.12.2026 | L24A | подтверждено | Ассистент | [viscosity](specs/stage1-actions.tsv#L382-L401) | — |
| 28.12.2026 | L25A | подтверждено | Ассистент | [hooke](specs/stage1-actions.tsv#L402-L421) | — |
| 28.12.2026 | L26A | подтверждено | Ассистент | [young](specs/stage1-actions.tsv#L422-L442) | — |
| 28.12.2026 | L27A | подтверждено | Ассистент | [material-graphs](specs/stage1-actions.tsv#L443-L463) | — |
| 28.12.2026 | L28A | подтверждено | Ассистент | [strain-energy](specs/stage1-actions.tsv#L464-L484) | — |

Статусы — в работе, на проверке, подтверждено, отложено, заблокировано, открыто повторно. Для блокировки назвать конкретную зависимость и доступную параллельную работу. Если обнаружен новый пробел, добавить новый постоянный ID без перенумерации старых. Исправление принятого решения оформлять новой записью со ссылкой на прежнюю.
