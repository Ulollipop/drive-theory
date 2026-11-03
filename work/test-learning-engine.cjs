'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const enginePath = path.resolve(__dirname, '../outputs/driving-theory/learning-engine.js');
const engine = require(enginePath);
const { buildMetrics, rankTopics, mergeAttempts, mergeLessonProgress, getLessonProgress, recordLessonStep, selectPersonalizedPack } = engine;
const DAY = 86400000, now = 40 * DAY;
const bank = [
  { id: 'q1', correct: 1, optionCount: 3, topicId: 'priority' },
  { id: 'q1-copy', correct: 1, optionCount: 3, topicId: 'priority' },
  { id: 'q2', correct: 0, optionCount: 2, topicId: 'signs' },
  { id: 'q3', correct: 2, optionCount: 3, topicId: 'parking' },
  { id: 'unmapped', correct: 0, optionCount: 2 }
];
const options = { now, canonicalMap: { 'q1-copy': 'q1' } };
const make = (id, qids, answers, finishedAt = now - DAY, extra = {}) => ({ id, qids, answers, finishedAt, ...extra });
const owner = 'user-1';
const expectCode = (fn, code) => assert.throws(fn, error => error.code === code);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + name); }

test('empty and perfect histories never invent weaknesses', () => {
  const empty = buildMetrics([], bank, options);
  assert.equal(empty.questions.q1.status, 'unpracticed');
  assert.equal(empty.topics.priority.errorRate, null);
  assert.deepEqual(rankTopics(empty), []);
  assert.equal(selectPersonalizedPack(empty).emptyReason, 'no-history');
  const perfect = buildMetrics([make('perfect', ['q1', 'q2'], [1, 0])], bank, options);
  assert.equal(perfect.totals.correct, 2);
  assert.deepEqual(rankTopics(perfect), []);
  assert.deepEqual(rankTopics(perfect, { includeResolved: true }), []);
  assert.equal(selectPersonalizedPack(perfect).emptyReason, 'no-current-review-needs');
});

test('full-history frequency separates incorrect, skipped and recent errors', () => {
  const metrics = buildMetrics([
    make('a', ['q1', 'q2'], [0, null], now - 20 * DAY),
    make('b', ['q1', 'q2'], [0, 1]),
    make('c', ['q1'], [2], now)
  ], bank, options);
  assert.equal(metrics.questions.q1.incorrect, 3);
  assert.equal(metrics.questions.q1.recentIncorrect, 2);
  assert.equal(metrics.questions.q2.incorrect, 1);
  assert.equal(metrics.questions.q2.skipped, 1);
  assert.equal(metrics.questions.q2.errorRate, 1);
  assert.equal(metrics.questions.q2.answered, 1);
  assert.equal(metrics.totals.skipped, 1);
  assert.equal(metrics.topics.priority.priorityScore, 13);
  assert.deepEqual(rankTopics(metrics).map(topic => topic.id), ['priority', 'signs']);
});

test('recovery retains historical frequency without a permanent weakness', () => {
  const attempts = [make('a', ['q1'], [0], now - 5 * DAY), make('b', ['q1-copy'], [1], now - 2 * DAY)];
  const recovering = buildMetrics(attempts, bank, options);
  assert.equal(recovering.concepts.q1.status, 'reinforce');
  assert.equal(recovering.concepts.q1.recentlyResolved, true);
  assert.equal(recovering.concepts.q1.unresolved, false);
  assert.equal(recovering.concepts.q1.incorrect, 1);
  assert.equal(rankTopics(recovering).length, 1);
  attempts.push(make('c', ['q1'], [1]));
  const mastered = buildMetrics(attempts, bank, options);
  assert.equal(mastered.concepts.q1.mastered, true);
  assert.equal(mastered.topics.priority.status, 'mastered');
  assert.equal(mastered.topics.priority.incorrect, 1);
  assert.deepEqual(rankTopics(mastered), []);
  assert.equal(rankTopics(mastered, { includeResolved: true })[0].status, 'mastered');
  const oldRecovery = buildMetrics(attempts, bank, { ...options, now: now + 20 * DAY });
  assert.equal(oldRecovery.concepts.q1.recentlyResolved, false);
});

test('same-attempt duplicates cannot inflate mastery or erase an error', () => {
  const mixed = buildMetrics([make('a', ['q1', 'q1-copy'], [0, 1])], bank, options);
  assert.equal(mixed.totals.rawSeen, 2);
  assert.equal(mixed.totals.seen, 1);
  assert.equal(mixed.concepts.q1.lastOutcome, 'incorrect');
  assert.equal(mixed.questions['q1-copy'].correct, 1);
  assert.equal(mixed.concepts.q1.mastered, false);
  const allCorrect = buildMetrics([make('a', ['q1', 'q1-copy'], [1, 1])], bank, options);
  assert.equal(allCorrect.concepts.q1.consecutiveCorrect, 1);
  assert.equal(allCorrect.concepts.q1.mastered, false);
  expectCode(() => buildMetrics([], bank, { canonicalMap: { q1: 'q2', q2: 'q1' } }), 'INVALID_CANONICAL_MAP');
  expectCode(() => buildMetrics([], bank, { canonicalMap: { q1: 'q2' } }), 'CANONICAL_TOPIC_CONFLICT');
});

test('skipped-only work is a gap, never a selected wrong answer', () => {
  const metrics = buildMetrics([make('a', ['q3'], [null])], bank, options);
  assert.equal(metrics.topics.parking.incorrect, 0);
  assert.equal(metrics.topics.parking.answered, 0);
  assert.equal(metrics.topics.parking.errorRate, null);
  assert.equal(metrics.topics.parking.unresolvedSkipped, 1);
  assert.equal(metrics.topics.parking.unresolvedIncorrect, 0);
  assert.equal(rankTopics(metrics)[0].id, 'parking');
});

test('unmapped or explicitly unreviewed topics are not fabricated', () => {
  const metrics = buildMetrics([make('a', ['unmapped', 'q1'], [1, 0])], bank, {
    ...options, questionTopics: { q1: { topicId: 'guess', reviewed: false }, 'q1-copy': { reviewed: false } }
  });
  assert.equal(metrics.totals.incorrect, 2);
  assert.deepEqual(rankTopics(metrics), []);
  assert.equal(metrics.questions.q1.topicId, null);
  assert.equal(metrics.questions.unmapped.topicId, null);
});

test('invalid answer rows and unknown IDs cannot become wrong-answer evidence', () => {
  const attempt = make('a', ['missing', 'q1', 'q2', 'q3'], [0, 90, undefined, null]);
  const metrics = buildMetrics([attempt, { id: 'active', qids: ['q1'], answers: [0] }], bank, options);
  assert.equal(metrics.totals.incorrect, 0);
  assert.equal(metrics.totals.skipped, 1);
  assert.equal(metrics.diagnostics.length, 4);
  const valid = make('b', ['q1'], [0]);
  const duplicate = buildMetrics([valid, structuredClone(valid)], bank, options);
  assert.equal(duplicate.totals.seen, 1);
  expectCode(() => buildMetrics([valid, { ...valid, answers: [1] }], bank, options), 'ATTEMPT_CONFLICT');
});

test('ranking is deterministic, does not mutate input and caps at five', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: 'x' + i, correct: 0, optionCount: 2, topicId: 't' + i }));
  const attempts = [make('a', many.map(q => q.id), many.map(() => 1))];
  const original = JSON.stringify(attempts);
  const a = buildMetrics(attempts, many, { now });
  const b = buildMetrics([...attempts].reverse(), many, { now });
  assert.deepEqual(a, b);
  const ranked = rankTopics(a, { limit: 99 });
  assert.equal(ranked.length, 5);
  ranked[0].incorrect = 800;
  assert.equal(a.topics.t0.incorrect, 1);
  assert.equal(JSON.stringify(attempts), original);
  assert.deepEqual(rankTopics(a, { minEvidence: 2 }), []);
});

test('append-only multidevice merge is idempotent and rejects conflicts/owners', () => {
  const a = make('a', ['q1'], [1], now - DAY, { ownerId: owner });
  const b = make('b', ['q2'], [1], now, { ownerId: owner });
  const input = JSON.stringify([a, b]);
  const result = mergeAttempts([a], [a, b], { ownerId: owner });
  assert.deepEqual(result.attempts.map(row => row.id), ['b', 'a']);
  assert.deepEqual(result.addedIds, ['b']);
  assert.deepEqual(result.duplicateIds, ['a']);
  assert.equal(mergeAttempts(result.attempts, [a, b], { ownerId: owner }).attempts.length, 2);
  assert.equal(JSON.stringify([a, b]), input);
  expectCode(() => mergeAttempts([a], [{ ...b, ownerId: 'other' }], { ownerId: owner }), 'OWNER_MISMATCH');
  expectCode(() => mergeAttempts([a], [{ ...a, answers: [0] }], { ownerId: owner }), 'ATTEMPT_CONFLICT');
  expectCode(() => mergeAttempts([], [], {}), 'OWNER_REQUIRED');
  const legacy = make('legacy', ['q1'], [1]);
  expectCode(() => mergeAttempts([legacy], [], { ownerId: owner }), 'OWNER_REQUIRED');
  assert.equal(mergeAttempts([legacy], [], { ownerId: owner, localOwnerId: owner }).attempts[0].ownerId, owner);
  expectCode(() => mergeAttempts([legacy], [], { ownerId: owner, localOwnerId: 'other' }), 'OWNER_MISMATCH');
});

test('lesson progress merges step completion and keeps versions separate', () => {
  const lesson = { id: 'lesson-1', contentVersion: 1, requiredStepIds: ['rule', 'example', 'check'] };
  const left = { ownerId: owner, lessonId: lesson.id, contentVersion: 1, completedStepIds: ['rule'], startedAt: 10, updatedAt: 20 };
  const right = { ownerId: owner, lessonId: lesson.id, contentVersion: 1, completedStepIds: ['example', 'check'], startedAt: 12, updatedAt: 30, completedAt: 30 };
  const merged = mergeLessonProgress([left], [right], { ownerId: owner });
  assert.equal(merged.length, 1);
  assert.equal(merged[0].startedAt, 10);
  assert.equal(merged[0].updatedAt, 30);
  assert.equal(getLessonProgress(merged[0], lesson).complete, true);
  assert.deepEqual(mergeLessonProgress([right], [left], { ownerId: owner }), merged);
  assert.deepEqual(mergeLessonProgress(merged, merged, { ownerId: owner }), merged);
  const separate = mergeLessonProgress([left], [{ ...right, contentVersion: 2 }], { ownerId: owner });
  assert.equal(separate.length, 2);
  assert.equal(getLessonProgress(separate[0], { ...lesson, contentVersion: 2 }).versionMismatch, true);
  assert.equal(getLessonProgress(null, { id: 'empty', steps: [] }).complete, false);
  assert.equal(getLessonProgress({ ...left, completedStepIds: ['invented'], completedAt: 99 }, lesson).complete, false);
  expectCode(() => mergeLessonProgress([left], [{ ...right, ownerId: 'other' }], { ownerId: owner }), 'OWNER_MISMATCH');
});

test('recording a step is immutable, recognizes completion and rejects unknown steps', () => {
  const lesson = { id: 'small', steps: ['read', 'quiz'] };
  const first = recordLessonStep(null, lesson, 'read', { ownerId: owner, now: 10 });
  assert.equal(first.completedAt, null);
  const second = recordLessonStep(first, lesson, 'quiz', { ownerId: owner, now: 20 });
  assert.equal(second.completedAt, 20);
  assert.equal(first.completedStepIds.length, 1);
  assert.equal(getLessonProgress(second, lesson).progress, 1);
  const version2 = recordLessonStep(second, { ...lesson, contentVersion: 2 }, 'read', { ownerId: owner, now: 30 });
  assert.equal(version2.completedAt, null);
  assert.deepEqual(version2.completedStepIds, ['read']);
  expectCode(() => recordLessonStep(first, lesson, 'fake', { ownerId: owner, now: 20 }), 'UNKNOWN_STEP');
  expectCode(() => recordLessonStep(first, lesson, 'quiz', { ownerId: owner }), 'TIME_REQUIRED');
});

test('personalized packs use actual frequency and reviewed material only', () => {
  const metrics = buildMetrics([
    make('a', ['q1', 'q2'], [0, null]),
    make('b', ['q1'], [2], now)
  ], bank, options);
  const content = {
    lessons: [
      { id: 'priority-rule', topicId: 'priority', reviewed: true, order: 1 },
      { id: 'priority-draft', topicId: 'priority', reviewed: false },
      { id: 'sign-rule', topicId: 'signs', reviewed: false }
    ],
    questions: { q1: { reviewed: true }, q2: { reviewed: false }, 'q1-copy': { reviewed: true } }
  };
  const pack = selectPersonalizedPack(metrics, content, { language: 'en-ru' });
  assert.equal(pack.ready, true);
  assert.equal(pack.language, 'en-ru');
  assert.deepEqual(pack.lessonIds, ['priority-rule']);
  assert.deepEqual(pack.questionIds, ['q1']);
  assert.equal(pack.basis.incorrect, 2);
  assert.equal(pack.basis.skipped, 1);
  assert(pack.gaps.some(gap => gap.topicId === 'signs'));
  assert.equal(selectPersonalizedPack(metrics).emptyReason, 'reviewed-content-unavailable');
  const onlyUnseenDuplicate = selectPersonalizedPack(metrics, { questions: { 'q1-copy': { reviewed: true } } });
  assert.equal(onlyUnseenDuplicate.ready, false);
});

test('personal books retain historical revision without calling recovery a weakness', () => {
  const metrics = buildMetrics([
    make('a', ['q1'], [0], now - 4 * DAY),
    make('b', ['q1'], [1], now - 2 * DAY),
    make('c', ['q1'], [1], now)
  ], bank, options);
  const content = { questions: { q1: { reviewed: true } } };
  assert.equal(rankTopics(metrics).length, 0);
  const pack = selectPersonalizedPack(metrics, content);
  assert.equal(pack.ready, true);
  assert.equal(pack.topics[0].status, 'mastered');
  assert.equal(selectPersonalizedPack(metrics, content, { includeResolved: false }).ready, false);
});

test('real 1,139-question bank and browser export load without DOM or network', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(enginePath, 'utf8'), context);
  assert.equal(typeof context.DriveLearningEngine.buildMetrics, 'function');
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../outputs/driving-theory/data.js'), 'utf8') + '\nglobalThis.bank=TESTS;', context);
  const metrics = buildMetrics([], context.bank, { now });
  assert.equal(Object.keys(metrics.questions).length, 1139);
  assert.equal(metrics.totals.completedAttempts, 0);
});

console.log('\n' + passed + ' learning-engine checks passed.');
