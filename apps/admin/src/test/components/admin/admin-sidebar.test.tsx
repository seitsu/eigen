// The owner's block of the Admin sidebar has Single sign-on right after Guest access, the other page about who gets
// in, and an admin who is not the owner sees neither. Every admin has the Security log right after Guests.
import { afterAll, afterEach, expect, mock, test } from 'bun:test';
import { installHappyDom } from '@workspace/ui/test/happy-dom';
import { renderInDocument } from '@workspace/ui/test/render-in-document';

installHappyDom();

// An item is a router link that needs the app's layout, so each renders as its label and its target.
const realSidebar = { ...(await import('@workspace/ui/components/layout/sidebar')) };
const { createElement } = await import('react');
mock.module('@workspace/ui/components/layout/sidebar', () => ({
    ...realSidebar,
    SidebarItem: ({ label, to }: { label: string; to: string }) => createElement('a', { 'data-to': to }, label),
}));
afterAll(() => {
    mock.module('@workspace/ui/components/layout/sidebar', () => realSidebar);
});

const { AdminSidebar } = await import('../../../components/admin/admin-sidebar');

let unmount = async () => {};
afterEach(() => unmount());

async function items(isOwner: boolean) {
    let container: HTMLElement;
    ({ container, unmount } = await renderInDocument(createElement(AdminSidebar, { isOwner })));
    return [...container.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('data-to')]);
}

test('the owner sees Single sign-on right after Guest access', async () => {
    const shown = await items(true);
    const guestAccess = shown.findIndex(([label]) => label === 'Guest access');
    expect(shown[guestAccess + 1]).toEqual(['Single sign-on', '/sso']);
});

test('an admin who is not the owner has no Single sign-on', async () => {
    const shown = await items(false);
    expect(shown.map(([label]) => label)).not.toContain('Single sign-on');
});

test('every admin, the owner too, sees the Security log right after Guests', async () => {
    for (const isOwner of [false, true]) {
        const shown = await items(isOwner);
        const guests = shown.findIndex(([label]) => label === 'Guests');
        expect(shown[guests + 1]).toEqual(['Security log', '/security-log']);
        await unmount();
    }
});
