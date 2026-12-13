/**
 * sharedInboxRow — KAN-505: the friend row's two lines.
 */
import { sharedInboxRow } from '../../src/services/sharedInboxRow';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import type { SharedTask } from '../../src/types';

const shared = (id: string, sentBy: string, name: string, ms: number, over: Partial<SharedTask> = {}): SharedTask => ({
  id, taskId: id, title: `Task ${id}`, category: 'errands', sentBy, sentByName: name,
  sentAt: { toMillis: () => ms } as SharedTask['sentAt'], status: 'pending', ...over,
});

describe('sharedInboxRow', () => {
  it('is absent with nothing waiting', () => {
    expect(sharedInboxRow([])).toBeNull();
    expect(sharedInboxRow([shared('a', 'u1', 'Maya', 1, { status: 'accepted' })])).toBeNull();
  });

  it('one waiting: the sender, then the to-do', () => {
    expect(sharedInboxRow([shared('a', 'u1', 'Maya', 1)])).toEqual({
      title: 'Maya brushed a to-do your way', subtitle: 'Task a',
    });
  });

  it('names the sender as the inbox does: the @handle first', () => {
    expect(sharedInboxRow([shared('a', 'u1', 'Maya', 1, { sentByUsername: 'maya' })])?.title)
      .toBe('@maya brushed a to-do your way');
  });

  it('three from two people: the count in words and the newest sender "and others"', () => {
    expect(sharedInboxRow([
      shared('a', 'u1', 'Maya', 1), shared('b', 'u2', 'Rui', 3), shared('c', 'u1', 'Maya', 2),
    ])).toEqual({ title: 'Three to-dos brushed your way', subtitle: 'Rui and others' });
  });

  it('three from one person: the count in words and just the name', () => {
    expect(sharedInboxRow([
      shared('a', 'u1', 'Maya', 1), shared('b', 'u1', 'Maya', 3), shared('c', 'u1', 'Maya', 2),
    ])).toEqual({ title: 'Three to-dos brushed your way', subtitle: 'Maya' });
  });
});

describe('KAN-505 copy', () => {
  afterEach(() => setCopyLanguage('en'));

  it('en: the count in words, digits from ten; the a11y line', () => {
    expect(COPY.today.sharedWaitingMany(2)).toBe('Two to-dos brushed your way');
    expect(COPY.today.sharedWaitingMany(10)).toBe('10 to-dos brushed your way');
    expect(COPY.today.sharedFromAndOthers('Rui')).toBe('Rui and others');
    expect(COPY.today.sharedRowA11y('A', 'B')).toBe('A. B. Open shared to-dos.');
  });

  it('pt-PT: "to-do" is masculine', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.today.sharedWaitingMany(2)).toBe('Enviaram-te dois to-dos');
    expect(COPY.today.sharedWaitingMany(3)).toBe('Enviaram-te três to-dos');
    expect(COPY.today.sharedFromAndOthers('Rui')).toBe('Rui e outros');
    expect(COPY.today.sharedRowA11y('A', 'B')).toBe('A. B. Abrir to-dos partilhados.');
    expect(COPY.share.activityFeedReceived('Maya')).toBe('Maya enviou-te uma tarefa');
  });
});
