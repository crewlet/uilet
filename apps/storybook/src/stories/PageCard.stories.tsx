import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { VendorMark } from '@crewlethq/icons';
import { PageCard } from '@crewlethq/ui';

/**
 * A page somebody has open elsewhere (an application's own browser, a window
 * beside this one), as a chat shows it: its title, the site it is on, a small
 * still of it, and one control that brings it forward. Not a link: the page is
 * already open, so the card offers to show it rather than load it again.
 *
 * The still is what the application holds (a screenshot it took itself); the
 * card never fetches one. Only an inlined PNG or JPEG, a blob or a secure
 * address is drawn, and without one the card keeps its shape with the site's
 * mark in the frame.
 */
const meta: Meta<typeof PageCard> = {
  title: 'UI/PageCard',
  component: PageCard,
  decorators: [(Story) => <div style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 8 }}>{Story()}</div>],
};

export default meta;
type Story = StoryObj<typeof PageCard>;

/** A stand-in screenshot, drawn here so the story makes no request. */
function useStill(): string {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 200;
    const ink = canvas.getContext('2d');
    if (!ink) return '';
    ink.fillStyle = '#f4f4f6';
    ink.fillRect(0, 0, 320, 200);
    ink.fillStyle = '#1d1d24';
    ink.fillRect(0, 0, 320, 28);
    ink.fillStyle = '#d9d9e0';
    for (let row = 0; row < 5; row++) ink.fillRect(24, 48 + row * 28, 200 - row * 18, 12);
    ink.fillStyle = '#5b5bd6';
    ink.fillRect(232, 44, 64, 20);
    return canvas.toDataURL('image/png');
  }, []);
}

const apple = <VendorMark vendor="apple" size={12} />;

export const Cards: Story = {
  render: function Cards() {
    const still = useStill();
    return (
      <>
        <PageCard
          title="Users and Access: Integrations"
          site="appstoreconnect.apple.com"
          mark={apple}
          thumbnail={{ src: still, alt: 'The Integrations page with its keys listed' }}
          action={{ label: 'Show the browser', onPress: () => {} }}
        />
        <PageCard
          title="Users and Access: Integrations"
          site="appstoreconnect.apple.com"
          mark={apple}
          thumbnail={{ src: still, alt: 'The Integrations page with its keys listed' }}
          status="Waiting for you"
          statusTone="warning"
          action={{ label: 'Show the browser', onPress: () => {} }}
        />
        <PageCard
          title="Sign in"
          site="appleid.apple.com"
          mark={apple}
          thumbnail={{ src: still, alt: 'The sign-in page' }}
          loading
          action={{ label: 'Show the browser', onPress: () => {} }}
        />
      </>
    );
  },
};

/** NO STILL YET: the frame keeps its size and shows the site's mark, or a globe for none. */
export const WithoutAStill: Story = {
  render: () => (
    <>
      <PageCard title="Users and Access: Integrations" site="appstoreconnect.apple.com" mark={apple} />
      <PageCard
        title="Keys"
        site="example.com"
        action={{ label: 'Show the browser', onPress: () => {}, disabledReason: 'The browser is closed' }}
      />
    </>
  ),
};
