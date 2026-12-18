import { showDialog } from '../../src/services/dialog';
import { showForegroundMessage } from '../../src/services/foregroundMessage';

jest.mock('../../src/services/dialog', () => ({ showDialog: jest.fn() }));

describe('showForegroundMessage (KAN-609)', () => {
  it('shows nothing for a silent message', () => {
    showForegroundMessage({});
    expect(showDialog).not.toHaveBeenCalled();
  });

  it('shows the dialog for a message with a notification', () => {
    showForegroundMessage({ notification: { title: 'Hello', body: 'There' } });
    expect(showDialog).toHaveBeenCalledWith(expect.objectContaining({ title: 'Hello', body: 'There' }));
  });
});
