import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ballots, type Ballot } from '../ballots';
import { copy } from '../copy';
import { fakeTalkBackend } from '../testing/fake-talk-backend';
import { VoteScreen } from './vote-screen';

const survey = ballots.survey as Ballot;
const options = Object.values(copy.survey.options);

async function voteScreen(closed = false) {
  const fake = fakeTalkBackend();
  const view = await render(
    <VoteScreen backend={fake.backend} deviceId="device-1" ballot={survey} closed={closed} />,
  );
  const close = () =>
    view.rerender(
      <VoteScreen backend={fake.backend} deviceId="device-1" ballot={survey} closed />,
    );
  return { ...fake, close };
}
const option = (name: string) => screen.getByRole('radio', { name });
const vote = async (name: string) => {
  await act(async () => fireEvent.press(option(name)));
  await act(async () => {});
};

describe('VoteScreen', () => {
  it('asks the question with its four options as one radio group', async () => {
    await voteScreen();

    expect(screen.getByRole('header', { name: copy.survey.question })).toBeOnTheScreen();
    // Not `accessible` (that would merge the radios), so RNTL finds the group by label, not role.
    expect(screen.getByLabelText(copy.survey.question)).toHaveProp('accessibilityRole', 'radiogroup');
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    options.forEach((label) => expect(option(label)).not.toBeChecked());
  });

  it('sends the vote with the device id and says only that it is registered', async () => {
    const { backend } = await voteScreen();

    await vote('Ogni giorno');

    expect(backend.castVote).toHaveBeenCalledWith('device-1', 'survey', 'daily');
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    expect(option('Ogni giorno')).toBeChecked();
    expect(option('Mai')).not.toBeChecked();
    expect(backend.fetchTally).not.toHaveBeenCalled();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('lets the device change its vote while the phase is open', async () => {
    const { backend } = await voteScreen();

    await vote('Mai');
    await vote('Non posso più farne a meno');

    expect(backend.castVote.mock.calls).toEqual([
      ['device-1', 'survey', 'never'],
      ['device-1', 'survey', 'cant_live_without'],
    ]);
    expect(option('Non posso più farne a meno')).toBeChecked();
    expect(option('Mai')).not.toBeChecked();
  });

  it('takes one vote at a time, so the last choice is the one the server keeps', async () => {
    const { backend } = await voteScreen();
    backend.castVote.mockReturnValueOnce(new Promise(() => undefined));

    await vote('Mai');

    options.forEach((label) => expect(option(label)).toBeDisabled());
    expect(screen.queryByText(copy.vote.saved)).toBeNull();
  });

  it('ignores a second tap that lands before the screen updates', async () => {
    const { backend } = await voteScreen();

    await act(async () => {
      fireEvent.press(option('Mai'));
      fireEvent.press(option('Ogni giorno'));
    });

    expect(backend.castVote).toHaveBeenCalledTimes(1);
  });

  it('says when the vote did not go through, without marking it chosen, and accepts it again', async () => {
    const { backend } = await voteScreen();
    await vote('Mai');
    backend.castVote.mockRejectedValueOnce(new Error('offline'));

    await vote('Ogni giorno');
    expect(screen.getByText(copy.vote.failed)).toBeOnTheScreen();
    expect(screen.queryByText(copy.vote.saved)).toBeNull();
    // The server still holds the previous vote.
    expect(option('Ogni giorno')).not.toBeChecked();
    expect(option('Mai')).toBeChecked();

    await vote('Ogni giorno');
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    expect(option('Ogni giorno')).toBeChecked();
  });

  it('takes no more votes once the presenter closes the phase', async () => {
    const { close } = await voteScreen();
    await vote('Qualche volta');

    await act(async () => close());

    expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
    expect(screen.getByText(copy.vote.saved)).toBeOnTheScreen();
    options.forEach((label) => expect(option(label)).toBeDisabled());
  });

  it('opens already closed after a late join, without results', async () => {
    await voteScreen(true);

    expect(screen.getByText(copy.vote.closed)).toBeOnTheScreen();
    options.forEach((label) => expect(option(label)).toBeDisabled());
    expect(screen.queryByText(/%/)).toBeNull();
  });
});
