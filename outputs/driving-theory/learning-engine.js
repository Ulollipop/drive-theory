/* DriveLearningEngine: deterministic learning analytics and local/cloud merge helpers.
 * No network, storage, DOM, credentials, generated teaching content or dependencies.
 * See work/learning-engine-api.md for contracts and integration examples.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DriveLearningEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const DAY = 86400000;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const textId = value => typeof value === 'string' && value.trim().length > 0;
  const time = value => Number.isFinite(value) && value >= 0;
  const lexical = (a, b) => String(a).localeCompare(String(b), 'en');
  const cap = (value, fallback, max) => Number.isInteger(value) && value > 0 ? Math.min(value, max) : fallback;

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function stableStringify(value) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
    if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().filter(key => value[key] !== undefined)
        .map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
    }
    fail('INVALID_DATA', 'Only finite JSON data is supported.');
  }
  const clone = value => JSON.parse(stableStringify(value));

  function questionMap(input) {
    let rows;
    if (input instanceof Map) rows = [...input.values()];
    else if (Array.isArray(input)) rows = input.flatMap(item => Array.isArray(item.questions) ? item.questions : [item]);
    else rows = Object.entries(input || {}).map(([id, value]) => ({ ...value, id: value.id || id }));
    const result = new Map();
    rows.forEach(question => {
      if (!question || !textId(question.id) || !Number.isInteger(question.correct) || question.correct < 0) {
        fail('INVALID_QUESTION', 'Questions must have an ID and a nonnegative correct option index.');
      }
      const count = optionCount(question);
      if (count !== null && question.correct >= count) fail('INVALID_QUESTION', 'Correct option is outside the question options: ' + question.id);
      if (result.has(question.id)) fail('DUPLICATE_QUESTION', 'Question IDs must be unique: ' + question.id);
      result.set(question.id, question);
    });
    return result;
  }

  function optionCount(question) {
    if (Array.isArray(question.en?.opts)) return question.en.opts.length;
    if (Array.isArray(question.options)) return question.options.length;
    if (Number.isInteger(question.optionCount) && question.optionCount > 0) return question.optionCount;
    return null;
  }

  function topicFor(question, options) {
    const assignments = options.questionTopics || {};
    const assigned = assignments instanceof Map ? assignments.get(question.id) : own(assignments, question.id) ? assignments[question.id] : undefined;
    const candidate = assigned === undefined ? question : assigned;
    if (candidate && typeof candidate === 'object' && candidate.reviewed === false) return null;
    const id = typeof candidate === 'string' ? candidate : candidate?.topicId;
    return textId(id) ? id : null;
  }

  function canonicalResolver(options, questions) {
    const direct = options.canonicalMap || {};
    const get = id => direct instanceof Map ? direct.get(id) : own(direct, id) ? direct[id] : undefined;
    const cache = new Map();
    for (const id of questions.keys()) {
      const seen = new Set();
      let current = id;
      while (get(current) !== undefined && get(current) !== current) {
        if (seen.has(current)) fail('INVALID_CANONICAL_MAP', 'Canonical question mapping contains a cycle.');
        seen.add(current);
        current = get(current);
        if (!textId(current)) fail('INVALID_CANONICAL_MAP', 'Canonical IDs must be nonempty strings.');
      }
      cache.set(id, current);
    }
    return id => cache.get(id) || id;
  }

  function blank(id) {
    return { id, seen: 0, answered: 0, correct: 0, incorrect: 0, skipped: 0,
      recentIncorrect: 0, consecutiveCorrect: 0, lastSeen: null, lastOutcome: null,
      lastIncorrectAt: null, lastSkippedAt: null, lastCorrectAt: null, resolvedAt: null,
      lastAttemptId: null, lastAnswer: null };
  }

  function applyOutcome(metric, outcome, answer, timestamp, attemptId, now, recentWindow) {
    metric.seen++;
    metric[outcome]++;
    if (outcome !== 'skipped') metric.answered++;
    if (outcome === 'incorrect') {
      metric.lastIncorrectAt = timestamp;
      if (now - timestamp <= recentWindow && timestamp <= now) metric.recentIncorrect++;
    }
    if (outcome === 'skipped') metric.lastSkippedAt = timestamp;
    if (outcome === 'correct') {
      metric.lastCorrectAt = timestamp;
      metric.consecutiveCorrect++;
      if (metric.lastOutcome && metric.lastOutcome !== 'correct') metric.resolvedAt = timestamp;
    } else {
      metric.consecutiveCorrect = 0;
      metric.resolvedAt = null;
    }
    metric.lastSeen = timestamp;
    metric.lastOutcome = outcome;
    metric.lastAttemptId = attemptId;
    metric.lastAnswer = answer;
  }

  function finalize(metric, now, recentWindow, masteryThreshold) {
    const historicalGap = metric.incorrect + metric.skipped > 0;
    metric.errorRate = metric.answered ? metric.incorrect / metric.answered : null;
    metric.answerAccuracy = metric.answered ? metric.correct / metric.answered : null;
    metric.completionAccuracy = metric.seen ? metric.correct / metric.seen : null;
    metric.unresolved = metric.seen > 0 && metric.lastOutcome !== 'correct';
    metric.resolved = historicalGap && metric.lastOutcome === 'correct';
    metric.mastered = metric.consecutiveCorrect >= masteryThreshold;
    metric.recentlyResolved = metric.resolved && metric.resolvedAt !== null && now - metric.resolvedAt <= recentWindow && metric.resolvedAt <= now;
    metric.status = !metric.seen ? 'unpracticed' : metric.unresolved ? 'needs-practice'
      : metric.mastered ? 'mastered' : metric.resolved ? 'reinforce' : 'practiced';
    metric.historicalScore = 3 * metric.incorrect + metric.skipped + 2 * Number(metric.unresolved) + metric.recentIncorrect;
    metric.priorityScore = ['needs-practice', 'reinforce'].includes(metric.status) ? metric.historicalScore : 0;
    return metric;
  }

  /** Completed attempts use the app's {id, qids, answers, finishedAt} schema.
   * options: {now, recentDays:7, masteryThreshold:2, questionTopics, canonicalMap, topics}.
   * When now is omitted the newest completion timestamp is used, keeping this function deterministic.
   */
  function buildMetrics(attempts, questionInput, options = {}) {
    if (!Array.isArray(attempts)) fail('INVALID_ATTEMPTS', 'Attempts must be an array.');
    const questions = questionMap(questionInput);
    const resolve = canonicalResolver(options, questions);
    const recentDays = Number.isFinite(options.recentDays) && options.recentDays >= 0 ? options.recentDays : 7;
    const recentWindow = recentDays * DAY;
    const masteryThreshold = cap(options.masteryThreshold, 2, 100);
    const diagnostics = [];
    const unique = new Map();
    attempts.forEach(attempt => {
      if (!attempt || !textId(attempt.id) || !time(attempt.finishedAt) || !Array.isArray(attempt.qids)
        || !Array.isArray(attempt.answers) || attempt.answers.length !== attempt.qids.length || !attempt.qids.length) {
        diagnostics.push({ code: 'INVALID_ATTEMPT', attemptId: attempt?.id || null });
        return;
      }
      if (unique.has(attempt.id)) {
        if (stableStringify(unique.get(attempt.id)) !== stableStringify(attempt)) fail('ATTEMPT_CONFLICT', 'Different completed attempts share ID: ' + attempt.id);
        diagnostics.push({ code: 'DUPLICATE_ATTEMPT', attemptId: attempt.id });
        return;
      }
      unique.set(attempt.id, attempt);
    });
    const ordered = [...unique.values()].sort((a, b) => a.finishedAt - b.finishedAt || lexical(a.id, b.id));
    const now = time(options.now) ? options.now : ordered.reduce((max, a) => Math.max(max, a.finishedAt), 0);
    const byQuestion = new Map();
    const byConcept = new Map();
    const topicDefinitions = Array.isArray(options.topics) ? options.topics : Object.entries(options.topics || {}).map(([id, topic]) => ({ ...topic, id }));
    questions.forEach(question => {
      const topicId = topicFor(question, options);
      const canonicalId = resolve(question.id);
      byQuestion.set(question.id, { ...blank(question.id), questionId: question.id, canonicalId, topicId });
      if (!byConcept.has(canonicalId)) byConcept.set(canonicalId, { ...blank(canonicalId), canonicalId, questionIds: [], topicId });
      const concept = byConcept.get(canonicalId);
      if (concept.topicId && topicId && concept.topicId !== topicId) fail('CANONICAL_TOPIC_CONFLICT', 'Duplicate questions have different primary topics: ' + canonicalId);
      concept.topicId ||= topicId;
      concept.questionIds.push(question.id);
    });
    const severity = { correct: 0, skipped: 1, incorrect: 2 };
    let validAttempts = 0;
    for (const attempt of ordered) {
      const exposure = new Map();
      const visited = new Set();
      for (let index = 0; index < attempt.qids.length; index++) {
        const id = attempt.qids[index], answer = attempt.answers[index], question = questions.get(id);
        if (!question || visited.has(id)) {
          diagnostics.push({ code: question ? 'DUPLICATE_QUESTION_IN_ATTEMPT' : 'UNKNOWN_QUESTION', attemptId: attempt.id, questionId: id });
          continue;
        }
        visited.add(id);
        const count = optionCount(question);
        if (answer !== null && (!Number.isInteger(answer) || answer < 0 || count !== null && answer >= count)) {
          diagnostics.push({ code: 'INVALID_ANSWER', attemptId: attempt.id, questionId: id });
          continue;
        }
        const outcome = answer === null ? 'skipped' : answer === (options.questionForAttempt?.(attempt,id)||question).correct ? 'correct' : 'incorrect';
        applyOutcome(byQuestion.get(id), outcome, answer, attempt.finishedAt, attempt.id, now, recentWindow);
        const canonicalId = resolve(id);
        const previous = exposure.get(canonicalId);
        // One mastery exposure per conceptual question per attempt; a duplicate correct
        // answer cannot erase an earlier error or create two success streak entries.
        if (!previous || severity[outcome] > severity[previous.outcome]) exposure.set(canonicalId, { outcome, answer, questionId: id });
      }
      if (exposure.size) validAttempts++;
      for (const [id, value] of exposure) {
        const metric = byConcept.get(id);
        applyOutcome(metric, value.outcome, value.answer, attempt.finishedAt, attempt.id, now, recentWindow);
        metric.lastQuestionId = value.questionId;
      }
    }
    byQuestion.forEach(metric => finalize(metric, now, recentWindow, masteryThreshold));
    byConcept.forEach(metric => finalize(metric, now, recentWindow, masteryThreshold));
    const topics = new Map();
    const makeTopic = id => ({ id, topicId: id, seen: 0, answered: 0, correct: 0, incorrect: 0, skipped: 0,
      recentIncorrect: 0, lastSeen: null, conceptCount: 0, practicedConcepts: 0, unresolvedQuestions: 0,
      unresolvedIncorrect: 0, unresolvedSkipped: 0, masteredQuestions: 0, resolvedQuestions: 0,
      reinforcingQuestions: 0, recentlyResolvedQuestions: 0, conceptIds: [], questionIds: [] });
    topicDefinitions.forEach(topic => { if (textId(topic.id)) topics.set(topic.id, makeTopic(topic.id)); });
    byConcept.forEach(metric => {
      if (!metric.topicId) return;
      if (!topics.has(metric.topicId)) topics.set(metric.topicId, makeTopic(metric.topicId));
      const topic = topics.get(metric.topicId);
      ['seen', 'answered', 'correct', 'incorrect', 'skipped', 'recentIncorrect'].forEach(key => { topic[key] += metric[key]; });
      topic.conceptCount++;
      topic.practicedConcepts += Number(metric.seen > 0);
      topic.unresolvedQuestions += Number(metric.unresolved);
      topic.unresolvedIncorrect += Number(metric.lastOutcome === 'incorrect');
      topic.unresolvedSkipped += Number(metric.lastOutcome === 'skipped');
      topic.masteredQuestions += Number(metric.mastered);
      topic.resolvedQuestions += Number(metric.resolved);
      topic.reinforcingQuestions += Number(metric.status === 'reinforce');
      topic.recentlyResolvedQuestions += Number(metric.recentlyResolved);
      if (metric.lastSeen !== null) topic.lastSeen = Math.max(topic.lastSeen ?? 0, metric.lastSeen);
      topic.conceptIds.push(metric.id);
      topic.questionIds.push(...metric.questionIds);
    });
    topics.forEach(topic => {
      topic.errorRate = topic.answered ? topic.incorrect / topic.answered : null;
      topic.answerAccuracy = topic.answered ? topic.correct / topic.answered : null;
      topic.completionAccuracy = topic.seen ? topic.correct / topic.seen : null;
      topic.coverage = topic.conceptCount ? topic.practicedConcepts / topic.conceptCount : 0;
      topic.status = !topic.seen ? 'unpracticed' : topic.unresolvedQuestions ? 'needs-practice'
        : topic.reinforcingQuestions ? 'reinforce'
          : topic.masteredQuestions === topic.conceptCount && topic.conceptCount > 0 ? 'mastered' : 'practiced';
      topic.historicalScore = 3 * topic.incorrect + topic.skipped + 2 * topic.unresolvedQuestions + topic.recentIncorrect;
      topic.priorityScore = topic.unresolvedQuestions || topic.reinforcingQuestions ? topic.historicalScore : 0;
    });
    const totals = { completedAttempts: validAttempts, storedAttempts: unique.size, rawSeen: 0, seen: 0, answered: 0, correct: 0, incorrect: 0, skipped: 0, unresolvedQuestions: 0, masteredQuestions: 0 };
    byQuestion.forEach(metric => { totals.rawSeen += metric.seen; });
    byConcept.forEach(metric => {
      ['seen', 'answered', 'correct', 'incorrect', 'skipped'].forEach(key => { totals[key] += metric[key]; });
      totals.unresolvedQuestions += Number(metric.unresolved);
      totals.masteredQuestions += Number(metric.mastered);
    });
    return { now, recentDays, masteryThreshold, questions: Object.fromEntries(byQuestion), concepts: Object.fromEntries(byConcept), topics: Object.fromEntries(topics), totals, diagnostics };
  }

  function rankTopics(metrics, options = {}) {
    const minimum = cap(options.minEvidence, 1, 10000);
    const limit = cap(options.limit, 3, 5);
    return Object.values(metrics.topics || {}).filter(topic => topic.seen >= minimum
      && (topic.priorityScore > 0 || options.includeResolved === true && topic.incorrect + topic.skipped > 0))
      .sort((a, b) => b.priorityScore - a.priorityScore || b.historicalScore - a.historicalScore
        || b.incorrect - a.incorrect || (b.lastSeen ?? 0) - (a.lastSeen ?? 0) || lexical(a.id, b.id))
      .slice(0, limit).map(clone);
  }

  function expectedOwner(options) {
    if (!textId(options.ownerId)) fail('OWNER_REQUIRED', 'An expected ownerId is required for merging private progress.');
    return options.ownerId;
  }

  function checkOwner(record, sourceOwner, expected) {
    const declared = [record.ownerId, record.userId, record.student].filter(value => value !== undefined && value !== null);
    if (sourceOwner !== undefined && sourceOwner !== null) declared.push(sourceOwner);
    if (!declared.length) fail('OWNER_REQUIRED', 'Unowned records require explicit localOwnerId or remoteOwnerId.');
    if (declared.some(value => value !== expected)) fail('OWNER_MISMATCH', 'Progress belongs to a different student.');
  }

  /** Merge immutable completed attempts. Conflicting rows with the same ID fail;
   * unknown ownership fails unless a verified source owner is supplied.
   */
  function mergeAttempts(local, remote, options = {}) {
    const ownerId = expectedOwner(options);
    if (!Array.isArray(local) || !Array.isArray(remote)) fail('INVALID_ATTEMPTS', 'Both attempt collections must be arrays.');
    const merged = new Map(), addedIds = [], duplicateIds = [];
    [[local, options.localOwnerId, false], [remote, options.remoteOwnerId, true]].forEach(([rows, sourceOwner, incoming]) => {
      rows.forEach(row => {
        if (!row || !textId(row.id) || !time(row.finishedAt)) fail('INVALID_ATTEMPT', 'Only completed attempts with IDs can be merged.');
        checkOwner(row, sourceOwner, ownerId);
        const normalized = clone(row);
        normalized.ownerId = ownerId;
        // Aliases convey the same checked identity; normalize them for comparisons.
        delete normalized.userId;
        delete normalized.student;
        if (merged.has(row.id)) {
          if (stableStringify(merged.get(row.id)) !== stableStringify(normalized)) fail('ATTEMPT_CONFLICT', 'Completed attempt changed under ID: ' + row.id);
          duplicateIds.push(row.id);
        } else {
          merged.set(row.id, normalized);
          if (incoming) addedIds.push(row.id);
        }
      });
    });
    return { attempts: [...merged.values()].sort((a, b) => b.finishedAt - a.finishedAt || lexical(a.id, b.id)), addedIds, duplicateIds: [...new Set(duplicateIds)] };
  }

  const versionOf = record => String(record.contentVersion ?? '1');
  function progressRows(value) {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== 'object') fail('INVALID_PROGRESS', 'Lesson progress must be an array or keyed object.');
    return Object.entries(value).map(([lessonId, record]) => ({ ...record, lessonId: record.lessonId || lessonId }));
  }

  /** Union completed step IDs only within the same lesson/content version. */
  function mergeLessonProgress(local, remote, options = {}) {
    const ownerId = expectedOwner(options), result = new Map();
    [[progressRows(local), options.localOwnerId], [progressRows(remote), options.remoteOwnerId]].forEach(([rows, sourceOwner]) => {
      rows.forEach(row => {
        if (!row || !textId(row.lessonId) || !Array.isArray(row.completedStepIds) || row.completedStepIds.some(id => !textId(id))) {
          fail('INVALID_PROGRESS', 'Lesson progress requires a lessonId and completedStepIds.');
        }
        checkOwner(row, sourceOwner, ownerId);
        for (const key of ['startedAt', 'updatedAt', 'completedAt']) {
          if (row[key] !== undefined && row[key] !== null && !time(row[key])) fail('INVALID_PROGRESS', 'Invalid lesson progress timestamp.');
        }
        const contentVersion = versionOf(row), key = JSON.stringify([row.lessonId, contentVersion]);
        const previous = result.get(key);
        const both = [previous, row].filter(Boolean);
        const timestamps = name => both.map(item => item[name]).filter(time);
        result.set(key, {
          ownerId, lessonId: row.lessonId, contentVersion,
          completedStepIds: [...new Set(both.flatMap(item => item.completedStepIds))].sort(lexical),
          startedAt: timestamps('startedAt').length ? Math.min(...timestamps('startedAt')) : null,
          updatedAt: timestamps('updatedAt').length ? Math.max(...timestamps('updatedAt')) : null,
          completedAt: timestamps('completedAt').length ? Math.min(...timestamps('completedAt')) : null
        });
      });
    });
    return [...result.values()].sort((a, b) => lexical(a.lessonId, b.lessonId) || lexical(a.contentVersion, b.contentVersion));
  }

  function stepIds(lesson) {
    const steps = lesson.requiredStepIds || lesson.stepIds || lesson.steps?.map(step => typeof step === 'string' ? step : step.id) || [];
    if (!Array.isArray(steps) || steps.some(id => !textId(id))) fail('INVALID_LESSON', 'Lesson steps need stable string IDs.');
    return [...new Set(steps)];
  }

  function getLessonProgress(record, lesson) {
    if (!lesson || !textId(lesson.id)) fail('INVALID_LESSON', 'A lesson ID is required.');
    const required = stepIds(lesson);
    const matches = record && record.lessonId === lesson.id && versionOf(record) === versionOf(lesson);
    const saved = matches ? new Set(record.completedStepIds || []) : new Set();
    const completedStepIds = required.filter(id => saved.has(id));
    const remainingStepIds = required.filter(id => !saved.has(id));
    return { lessonId: lesson.id, contentVersion: versionOf(lesson), completedStepIds, remainingStepIds,
      completedSteps: completedStepIds.length, totalSteps: required.length,
      progress: required.length ? completedStepIds.length / required.length : 0,
      complete: required.length > 0 && remainingStepIds.length === 0,
      nextStepId: remainingStepIds[0] || null, versionMismatch: !!record && !matches };
  }

  function recordLessonStep(record, lesson, stepId, options = {}) {
    const ownerId = expectedOwner(options);
    if (!time(options.now)) fail('TIME_REQUIRED', 'Pass an explicit timestamp when recording a lesson step.');
    if (!stepIds(lesson).includes(stepId)) fail('UNKNOWN_STEP', 'Step does not belong to this lesson.');
    if (record) checkOwner(record, options.localOwnerId, ownerId);
    const prior = getLessonProgress(record, lesson);
    const updated = { ownerId, lessonId: lesson.id, contentVersion: versionOf(lesson),
      completedStepIds: [...new Set([...prior.completedStepIds, stepId])],
      startedAt: !prior.versionMismatch && time(record?.startedAt) ? record.startedAt : options.now,
      updatedAt: options.now, completedAt: null };
    if (getLessonProgress(updated, lesson).complete) updated.completedAt = !prior.versionMismatch && time(record?.completedAt) ? record.completedAt : options.now;
    return updated;
  }

  /** Return a content-selection manifest, never fabricated lessons or a fake PDF.
   * Only explicitly reviewed lessons and question explanations are selected.
   */
  function selectPersonalizedPack(metrics, content = {}, options = {}) {
    const ranked = rankTopics(metrics, { limit: options.limit || 5, minEvidence: options.minEvidence, includeResolved: options.includeResolved !== false });
    const lessons = Array.isArray(content.lessons) ? content.lessons : Object.values(content.lessons || {});
    const explanations = content.questions || {};
    const maximumQuestions = cap(options.questionsPerTopic, 5, 20);
    const maximumLessons = cap(options.lessonsPerTopic, 2, 10);
    const gaps = [], topics = [];
    ranked.forEach(topic => {
      const lessonIds = lessons.filter(lesson => lesson.topicId === topic.id && lesson.reviewed === true && textId(lesson.id))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || lexical(a.id, b.id)).slice(0, maximumLessons).map(lesson => lesson.id);
      const candidates = topic.conceptIds.map(id => metrics.concepts[id]).filter(metric => metric && metric.incorrect + metric.skipped > 0)
        .sort((a, b) => b.priorityScore - a.priorityScore || b.incorrect - a.incorrect || b.skipped - a.skipped || (b.lastSeen ?? 0) - (a.lastSeen ?? 0) || lexical(a.id, b.id));
      const questionIds = [];
      candidates.slice(0, maximumQuestions).forEach(concept => {
        const id = concept.questionIds.filter(id => metrics.questions[id].incorrect + metrics.questions[id].skipped > 0).sort((a, b) => {
          const left = metrics.questions[a], right = metrics.questions[b];
          return right.incorrect - left.incorrect || right.skipped - left.skipped || (right.lastSeen ?? 0) - (left.lastSeen ?? 0) || lexical(a, b);
        }).find(id => explanations[id]?.reviewed === true);
        if (id) questionIds.push(id);
        else gaps.push({ code: 'MISSING_REVIEWED_EXPLANATION', topicId: topic.id, canonicalId: concept.id, questionIds: [...concept.questionIds] });
      });
      if (!lessonIds.length) gaps.push({ code: 'MISSING_REVIEWED_LESSON', topicId: topic.id });
      if (lessonIds.length || questionIds.length) topics.push({ topicId: topic.id, status: topic.status, incorrect: topic.incorrect, skipped: topic.skipped, answered: topic.answered, lastSeen: topic.lastSeen, lessonIds, questionIds });
    });
    const lessonIds = [...new Set(topics.flatMap(topic => topic.lessonIds))];
    const questionIds = [...new Set(topics.flatMap(topic => topic.questionIds))];
    const ready = lessonIds.length + questionIds.length > 0;
    return { kind: 'personalized-review', generatedAt: metrics.now, language: options.language || 'en',
      basis: { completedAttempts: metrics.totals.completedAttempts, incorrect: metrics.totals.incorrect, skipped: metrics.totals.skipped },
      requestedTopicIds: ranked.map(topic => topic.id), topics, topicIds: topics.map(topic => topic.topicId), lessonIds, questionIds, gaps, ready,
      emptyReason: ready ? null : !metrics.totals.completedAttempts ? 'no-history' : !ranked.length ? 'no-current-review-needs' : 'reviewed-content-unavailable' };
  }

  return Object.freeze({ buildMetrics, rankTopics, mergeAttempts, mergeLessonProgress, getLessonProgress, recordLessonStep, selectPersonalizedPack });
});
