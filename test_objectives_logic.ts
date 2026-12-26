import assert from 'node:assert/strict';
import {
  filterChatHistoryForAI,
  getExcludedObjectiveTitles,
  getFinishedObjectives,
  getForgottenObjectiveTitles,
  getPendingObjectives,
  isObjectiveTask,
  mentionsExcludedObjective,
  recordForgottenObjectiveTitle,
  shouldExcludeSessionFromMemory,
  unrememberForgottenObjectiveTitle,
} from './utils/objectives.ts';
import type { Task } from './types.ts';

// Minimal localStorage polyfill for Node verification
const store = new Map<string, string>();
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = {
  getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
  setItem: (key: string, value: string) => {
    store.set(key, String(value));
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
  clear: () => {
    store.clear();
  },
};

const makeTask = (overrides: Partial<Task>): Task => ({
  id: overrides.id || 't1',
  title: overrides.title || 'Sample Objective',
  isRepeating: false,
  priority: 'medium',
  totalTimeSpent: 0,
  completed: false,
  color: '#a3e635',
  status: 'todo',
  subtasks: [],
  tags: [],
  category: 'objective',
  ...overrides,
});

// 1. Objective filtering excludes missions and Primary Directive
const sampleTasks: Task[] = [
  makeTask({ id: '1', title: 'Study Java', completed: false, category: 'objective' }),
  makeTask({ id: '2', title: 'Build Auth Flow', completed: true, completedAt: Date.now(), category: 'objective' }),
  makeTask({ id: '3', title: 'Kanban Mission', completed: false, category: 'mission' }),
  makeTask({ id: '4', title: 'Primary Directive', completed: false, category: 'objective' }),
];

assert.equal(isObjectiveTask(sampleTasks[0]), true);
assert.equal(isObjectiveTask(sampleTasks[2]), false);
assert.equal(isObjectiveTask(sampleTasks[3]), false);

assert.deepEqual(
  getPendingObjectives(sampleTasks).map(t => t.id),
  ['1']
);
assert.deepEqual(
  getFinishedObjectives(sampleTasks).map(t => t.id),
  ['2']
);

// 2. Deleted objective tracking & excluded title collection
localStorage.clear();
recordForgottenObjectiveTitle('Read Clean Code');
recordForgottenObjectiveTitle('read clean code'); // deduplicated case-insensitively
recordForgottenObjectiveTitle('Build Auth Flow');

assert.deepEqual(getForgottenObjectiveTitles(), ['Build Auth Flow', 'read clean code']);
assert.deepEqual(getExcludedObjectiveTitles(sampleTasks), ['Build Auth Flow', 'read clean code']);

unrememberForgottenObjectiveTitle('Read Clean Code');
assert.deepEqual(getForgottenObjectiveTitles(), ['Build Auth Flow']);

// 3. Cross-conversation memory exclusion
const excluded = ['Build Auth Flow', 'DSA Practice'];

// Session mentioning finished objective -> excluded
assert.equal(
  shouldExcludeSessionFromMemory(
    {
      title: 'Finishing auth work',
      messages: [
        { id: 'u1', sender: 'user', text: 'I finally finished Build Auth Flow today' },
        { id: 'z1', sender: 'zeincy', text: 'Good. Move to the next target.' },
      ],
    },
    excluded
  ),
  true
);

// Session from clicking Focus on an objective in Zeincy -> excluded
assert.equal(
  shouldExcludeSessionFromMemory(
    {
      title: 'I am starting focus on "Study Java".',
      messages: [
        { id: 'u1', sender: 'user', text: 'I am starting focus on "Study Java".' },
        { id: 'z1', sender: 'zeincy', text: 'Lock in on Study Java now.' },
      ],
    },
    excluded
  ),
  true
);

// Session about unrelated distraction habit with a synthetic greeting listing pending objectives -> NOT excluded
assert.equal(
  shouldExcludeSessionFromMemory(
    {
      title: 'I keep scrolling reels at night',
      messages: [
        {
          id: 'init-daily',
          sender: 'zeincy',
          text: 'Good evening. You have 1 pending objective: "Build Auth Flow". Which one shall we conquer first?',
        },
        { id: 'u1', sender: 'user', text: 'I keep scrolling reels at night instead of sleeping' },
        { id: 'z1', sender: 'zeincy', text: 'Put the phone in another room and go to sleep.' },
      ],
    },
    excluded
  ),
  false
);

// Boundary-safe matching prevents false positives like "art" inside "start"
assert.equal(mentionsExcludedObjective('I will start now', ['art']), false);
assert.equal(mentionsExcludedObjective('I finished art class', ['art']), true);

// 4. Active chat history filtering drops finished objective turns & objective-launch turns cleanly
const filteredHistory = filterChatHistoryForAI(
  [
    { role: 'user', text: 'I am starting focus on "Study Java".' },
    { role: 'zeincy', text: 'Execute Study Java without looking away.' },
    { role: 'user', text: 'I finished Build Auth Flow earlier.' },
    { role: 'zeincy', text: 'Stop celebrating Build Auth Flow and keep moving.' },
    { role: 'user', text: 'I keep getting distracted by Instagram reels.' },
    { role: 'zeincy', text: 'Close the feed immediately and lock in.' },
  ],
  excluded
);

assert.deepEqual(filteredHistory, [
  { role: 'user', text: 'I keep getting distracted by Instagram reels.' },
  { role: 'zeincy', text: 'Close the feed immediately and lock in.' },
]);

console.log('ALL OBJECTIVES TESTS PASSED');
