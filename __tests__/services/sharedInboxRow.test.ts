/**
 * sharedInboxRow — KAN-505: the friend row's two lines.
 */
import { sharedInboxRow } from '../../src/services/sharedInboxRow';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import type { FriendRequest, TaskRequest } from '../../src/types';

const createdAt = (ms: number) => ({ toMillis: () => ms }) as TaskRequest['createdAt'];
const shared = (id: string, from: string, username: string, ms: number): FriendRequest => ({
  id, type: 'task', from, username, photoURL: null, taskId: id,
  task: { title: `Task ${id}`, category: 'errands' }, createdAt: createdAt(ms),
});

describe('sharedInboxRow', () => {
  it('is absent with nothing waiting, and for an invite, which only lights the bell', () => {
    expect(sharedInboxRow([])).toBeNull();
    expect(sharedInboxRow([{
      id: 'invite_u1', type: 'invite', from: 'u1', username: 'maya', photoURL: null, createdAt: createdAt(1),
    }])).toBeNull();
  });

  it('one waiting: the sender, then the task', () => {
    expect(sharedInboxRow([shared('a', 'u1', 'maya', 1)])).toEqual({ title: '@maya sent you a task', subtitle: 'Task a' });
  });

  it('three from two people: the count in words and the newest sender "and others"', () => {
    expect(sharedInboxRow([shared('a', 'u1', 'maya', 1), shared('b', 'u2', 'rui', 3), shared('c', 'u1', 'maya', 2)]))
      .toEqual({ title: 'Three tasks sent your way', subtitle: '@rui and others' });
  });

  it('three from one person: the count in words and just the name', () => {
    expect(sharedInboxRow([shared('a', 'u1', 'maya', 1), shared('b', 'u1', 'maya', 3), shared('c', 'u1', 'maya', 2)]))
      .toEqual({ title: 'Three tasks sent your way', subtitle: '@maya' });
  });
});

describe('KAN-505 copy', () => {
  afterEach(() => setCopyLanguage('en'));

  it('en: the count in words, digits from ten; the a11y line', () => {
    expect(COPY.today.sharedWaitingMany(2)).toBe('Two tasks sent your way');
    expect(COPY.today.sharedWaitingMany(10)).toBe('10 tasks sent your way');
    expect(COPY.today.sharedFromAndOthers('Rui')).toBe('Rui and others');
    expect(COPY.today.sharedRowA11y('A', 'B')).toBe('A. B. Open shared tasks.');
  });

  it('pt-PT: "tarefas" is feminine', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.today.sharedWaitingMany(2)).toBe('Enviaram-te duas tarefas');
    expect(COPY.today.sharedWaitingMany(3)).toBe('Enviaram-te três tarefas');
    expect(COPY.today.sharedFromAndOthers('Rui')).toBe('Rui e outros');
    expect(COPY.today.sharedRowA11y('A', 'B')).toBe('A. B. Abrir tarefas partilhadas.');
    expect(COPY.share.activityFeedReceived('Maya')).toBe('Maya enviou-te uma tarefa');
  });
});
